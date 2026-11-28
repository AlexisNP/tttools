#!/usr/bin/env python3
"""Smoke test for leim-tools against a running Nuxt server + local Supabase.

Usage: python3 -I scripts/smoke.py . [base_url]   (TEMPORARY: remove after the dependency upgrade)
Prints one PASS/FAIL line per check; exits 1 if any check failed.
Creates a throwaway user + world + calendar + event and deletes them afterwards.
"""
import base64, hashlib, html, json, os, re, secrets, subprocess, sys, time
import urllib.error, urllib.parse, urllib.request

PROJECT = sys.argv[1]
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:3100"
SUPA = "http://127.0.0.1:54421"
MAIL = "http://127.0.0.1:54424"
DB_CONTAINER = "supabase_db_leim-tools"
EMAIL = f"smoke-{secrets.token_hex(3)}@example.com"

env = dict(l.strip().split("=", 1) for l in open(os.path.join(PROJECT, ".env")) if "=" in l)
KEY = env["SUPABASE_KEY"]
COOKIE_NAME = "sb-" + urllib.parse.urlparse(env["SUPABASE_URL"]).hostname.split(".")[0] + "-auth-token"

failures = 0


def report(ok, name, detail=""):
    global failures
    failures += 0 if ok else 1
    print(f"{'PASS' if ok else 'FAIL'}  {name:<34} {detail}", flush=True)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def http(method, url, body=None, headers=None, follow=True):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers=headers or {})
    if data is not None:
        req.add_header("Content-Type", "application/json")
    opener = urllib.request.build_opener() if follow else urllib.request.build_opener(NoRedirect)
    try:
        with opener.open(req, timeout=120) as r:
            return r.status, r.read().decode(errors="replace"), dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(errors="replace"), dict(e.headers)


def jget(s):
    """Parse JSON; unwrap Supabase's {data, error, status...} envelope that some endpoints return as-is."""
    try:
        v = json.loads(s)
    except Exception:
        return None
    if isinstance(v, dict) and "data" in v and "error" in v and "status" in v:
        return v["data"]
    return v


# ---------- Public pages ----------
status, explore, _ = http("GET", f"{BASE}/explore")
report(status == 200 and "Léïm" in explore, "GET /explore (seeded world)", f"{status}")
short_ids = sorted(set(re.findall(r'href="/calendars/([A-Za-z0-9_-]+)"', explore)))
for path in ["/", "/about", "/my/"] + [f"/calendars/{s}" for s in short_ids[:1]]:
    status, body, _ = http("GET", BASE + path)
    report(status == 200, f"GET {path}", f"{status} {len(body)}B")
report(bool(short_ids), "explore lists a calendar link", ",".join(short_ids[:1]))

for path in ["/api/worlds/query", "/api/calendars/query?id=1&full=true"]:
    status, body, _ = http("GET", BASE + path)
    report(status == 200 and jget(body) is not None, f"GET {path}", f"{status}")

# ---------- Magic-link login (PKCE, same flow as EmailLogin.vue) ----------
verifier = secrets.token_hex(32)
challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
http("DELETE", f"{MAIL}/api/v1/messages")
status, body, _ = http(
    "POST", f"{SUPA}/auth/v1/otp?redirect_to={urllib.parse.quote(BASE + '/my/')}",
    {"email": EMAIL, "create_user": True, "code_challenge": challenge, "code_challenge_method": "s256",
     "data": {"full_name": "Smoke Tester", "avatar_url": "https://example.com/a.png"}},
    {"apikey": KEY},
)
report(status == 200, "Supabase: send magic link", f"{status}")

link = None
for _ in range(20):
    msgs = (jget(http("GET", f"{MAIL}/api/v1/messages")[1]) or {}).get("messages") or []
    mine = [m for m in msgs if any(t.get("Address") == EMAIL for t in m.get("To", []))]
    if mine:
        msg = jget(http("GET", f"{MAIL}/api/v1/message/{mine[0]['ID']}")[1])
        m = re.search(r'href="([^"]*verify[^"]*)"', msg["HTML"])
        link = html.unescape(m.group(1)) if m else None
        break
    time.sleep(0.5)
report(bool(link), "Mail catcher: magic link received")

session = None
if link:
    _, _, headers = http("GET", link, follow=False)
    location = headers.get("Location", "")
    code = urllib.parse.parse_qs(urllib.parse.urlparse(location).query).get("code", [None])[0]
    report(location.startswith(BASE + "/my/") and bool(code), "Magic link redirects to /my/?code=")
    status, body, _ = http("POST", f"{SUPA}/auth/v1/token?grant_type=pkce",
                           {"auth_code": code, "code_verifier": verifier}, {"apikey": KEY})
    session = jget(body) if status == 200 else None
    report(bool(session and session.get("access_token")), "Exchange code for session", f"{status}")

if not session:
    print("Aborting authenticated checks: no session.")
    sys.exit(1)

user_id = session["user"]["id"]
payload = session["access_token"].split(".")[1]
claims = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
report(claims.get("user_role") == "user", "Access-token hook adds user_role", str(claims.get("user_role")))

# @supabase/ssr cookie format: "base64-" + base64url(JSON), chunked at 3180 chars
value = "base64-" + base64.urlsafe_b64encode(json.dumps(session).encode()).rstrip(b"=").decode()
chunks = [value[i:i + 3180] for i in range(0, len(value), 3180)]
cookie = (f"{COOKIE_NAME}={value}" if len(chunks) == 1
          else "; ".join(f"{COOKIE_NAME}.{i}={c}" for i, c in enumerate(chunks)))
auth = {"Cookie": cookie}

# ---------- Authenticated CRUD through the Nuxt API ----------
world_id = calendar_id = event_id = None
try:
    status, body, _ = http("GET", f"{BASE}/my/", headers=auth)
    report(status == 200, "GET /my/ (logged in)", f"{status}")
    # /my/ is the auth callback route, which the Supabase module renders client-side only.
    # "/" is server-rendered: useSupabaseUser() is resolved there and shipped in the payload.
    status, body, _ = http("GET", f"{BASE}/", headers=auth)
    report(status == 200 and user_id in body, "SSR payload carries the user (sub)")
    report("Smoke Tester" in body, "SSR payload has user_metadata")

    status, body, _ = http("POST", f"{BASE}/api/worlds/create",
                           {"name": "Smoke world", "gmId": user_id}, auth)
    world_id = (jget(body) or {}).get("id")
    report(status == 200 and bool(world_id), "POST /api/worlds/create", f"{status} id={world_id}")

    status, body, _ = http("GET", f"{BASE}/api/worlds/query?gmId={user_id}", headers=auth)
    names = [w.get("name") for w in jget(body)] if isinstance(jget(body), list) else []
    report(status == 200 and "Smoke world" in names, "GET /api/worlds/query?gmId=", f"{status}")

    status, body, _ = http("PATCH", f"{BASE}/api/worlds/{world_id}",
                           {"name": "Smoke world 2", "gmId": user_id}, auth)
    report(status == 200, "PATCH /api/worlds/:id", f"{status}")

    status, body, _ = http("POST", f"{BASE}/api/calendars/create", {
        "name": "Smoke calendar", "worldId": world_id, "today": {"day": 1, "month": 0, "year": 1},
        "months": [{"name": "Smokemonth", "days": 30}],
    }, auth)
    calendar_id = (jget(body) or {}).get("id")
    report(status == 200 and bool(calendar_id), "POST /api/calendars/create", f"{status} id={calendar_id}")

    if calendar_id:
        status, body, _ = http("POST", f"{BASE}/api/calendars/events/create", {
            "event": {"title": "Smoke event", "startDate": {"day": 2, "month": 0, "year": 1}},
            "calendarId": calendar_id,
        }, auth)
        event_id = (jget(body) or {}).get("id")
        report(status == 200 and bool(event_id), "POST /api/calendars/events/create", f"{status} id={event_id}")

        status, body, _ = http("GET", f"{BASE}/api/calendars/query?id={calendar_id}&full=true", headers=auth)
        cal = jget(body) or {}
        titles = [e.get("title") for e in cal.get("events", [])]
        report(status == 200 and "Smoke event" in titles, "GET calendar shows new event", f"{status}")

        if event_id:
            status, _, _ = http("DELETE", f"{BASE}/api/calendars/events/{event_id}", headers=auth)
            report(status in (200, 204), "DELETE /api/calendars/events/:id", f"{status}")
            event_id = None
        status, _, _ = http("DELETE", f"{BASE}/api/calendars/{calendar_id}", headers=auth)
        report(status in (200, 204), "DELETE /api/calendars/:id", f"{status}")
        calendar_id = None

    status, _, _ = http("DELETE", f"{BASE}/api/worlds/{world_id}", headers=auth)
    report(status in (200, 204), "DELETE /api/worlds/:id", f"{status}")
    world_id = None
finally:
    # Remove whatever is left, then the throwaway user (public.users has no ON DELETE CASCADE)
    sql = f"""
      delete from public.calendar_events where calendar_id in (select c.id from public.calendars c join public.worlds w on w.id=c.world_id where w.gm_id='{user_id}');
      delete from public.calendar_months where calendar_id in (select c.id from public.calendars c join public.worlds w on w.id=c.world_id where w.gm_id='{user_id}');
      delete from public.calendars where world_id in (select id from public.worlds where gm_id='{user_id}');
      delete from public.worlds where gm_id='{user_id}';
      delete from public.user_roles where user_id='{user_id}';
      delete from public.users where id='{user_id}';
      delete from auth.users where id='{user_id}';
    """
    r = subprocess.run(["docker", "exec", DB_CONTAINER, "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-qc", sql],
                       capture_output=True, text=True)
    report(r.returncode == 0, "Cleanup throwaway data", r.stderr.strip()[:120])
    http("DELETE", f"{MAIL}/api/v1/messages")

print(f"\n{failures} failure(s)")
sys.exit(1 if failures else 0)
