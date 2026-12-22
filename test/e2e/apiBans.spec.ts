import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { fetch, setup } from "@nuxt/test-utils/e2e"
import {
  admin,
  createCalendar,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  today,
  type TestUser
} from "./helpers/supabase"

async function call(user: TestUser | null, method: string, path: string, body?: unknown) {
  const res = await fetch(path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(user ? { cookie: user.cookie } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}

describe("banned accounts in the API", async () => {
  await setup({ host: inject("e2eHost") })

  let banned: TestUser
  let other: TestUser
  let world: { id: number; name: string }
  let calendar: { id: number; short_id: string; name: string }
  let eventId: number
  let monthId: number

  const visibleCalendar = async (user: TestUser | null) =>
    (await call(user, "GET", `/api/calendars/query?shortId=${calendar.short_id}`)).body.data?.id
  const event = () => ({ title: "New event", startDate: today })
  const month = () => ({ name: "Quarto", days: 30, position: 3, calendar_id: calendar.id })
  const newWorld = (user: TestUser) => ({ name: "New world", gmId: user.id })

  function writes(): [method: string, path: string, body?: unknown][] {
    return [
      ["POST", "/api/worlds/create", newWorld(banned)],
      ["PATCH", `/api/worlds/${world.id}`, newWorld(banned)],
      ["POST", `/api/worlds/${world.id}/banner`],
      ["DELETE", `/api/worlds/${world.id}/banner`],
      ["POST", "/api/calendars/create", { name: "New calendar", worldId: world.id }],
      ["PATCH", `/api/calendars/${calendar.id}`, { name: "Renamed", worldId: world.id }],
      ["POST", "/api/calendars/events/create", { event: event(), calendarId: calendar.id }],
      ["PATCH", `/api/calendars/events/${eventId}`, { event: event(), calendarId: calendar.id }],
      ["POST", "/api/calendars/months/create", month()],
      ["PATCH", `/api/calendars/months/${monthId}`, month()],
      ["DELETE", `/api/calendars/months/${monthId}`],
      ["PATCH", "/api/account/profile", { name: "New name" }],
      ["POST", "/api/reports/create", { target: "world", targetId: world.id, reason: "spam" }],
      ["POST", "/api/moderation/request-review", { target: "world", targetId: world.id }]
    ]
  }

  async function ban(expiresAt: string | null) {
    const { error } = await admin
      .from("account_bans")
      .upsert({ user_id: banned.id, reasons: ["spam"], expires_at: expiresAt })
    expect(error).toBeNull()
  }

  beforeAll(async () => {
    ;[banned, other] = await Promise.all([createUser("Banned"), createUser("Other")])
    world = await createWorld(banned)
    calendar = await createCalendar(world.id)
    eventId = (await createEvent(calendar.id, "Old event")).id
    const { data } = await admin
      .from("calendar_months")
      .select("id")
      .eq("calendar_id", calendar.id)
      .eq("position", 2)
      .single()
    monthId = data!.id
  })

  afterAll(() => Promise.all([banned, other].map(deleteUser)))

  it("tells visitors nothing about bans", async () => {
    for (const [method, path, body] of writes()) {
      const res = await call(null, method, path, body)
      expect(JSON.stringify(res.body), `${method} ${path}`).not.toContain("account_banned")
    }
    for (const path of ["/api/reports/create", "/api/moderation/request-review"]) {
      expect((await call(null, "POST", path, {})).status).toBe(403)
    }
    expect((await call(null, "PATCH", "/api/account/profile", { name: "Name" })).status).toBe(403)
  })

  it.each([
    ["for a time", () => new Date(Date.now() + 86_400_000).toISOString()],
    ["for good", () => null]
  ])("refuses everything someone banned %s could post", async (_, expiresAt) => {
    await ban(expiresAt())

    const refused = writes()
    expect(refused).toHaveLength(14)
    for (const [method, path, body] of refused) {
      const res = await call(banned, method, path, body)
      expect(res.status, `${method} ${path}`).toBe(403)
      expect(res.body.data.errors, `${method} ${path}`).toEqual([
        { path: [], code: "account_banned", message: expect.any(String) }
      ])
    }

    const { data } = await admin
      .from("worlds")
      .select("name, calendars (name, calendar_months (name), calendar_events (title))")
      .eq("gm_id", banned.id)
    expect(data).toEqual([
      {
        name: world.name,
        calendars: [
          {
            name: calendar.name,
            calendar_months: [{ name: "Primo" }, { name: "Secundo" }, { name: "Tertio" }],
            calendar_events: [{ title: "Old event" }]
          }
        ]
      }
    ])
  })

  it("hides the calendar from others, not from its owner", async () => {
    expect(await visibleCalendar(null)).toBeUndefined()
    expect(await visibleCalendar(other)).toBeUndefined()
    expect(await visibleCalendar(banned)).toBe(calendar.id)
  })

  it("leaves other people alone", async () => {
    const res = await call(other, "POST", "/api/worlds/create", newWorld(other))
    expect(res.status).toBe(200)
  })

  it("still lets the banned person see, export and delete, and close their account", async () => {
    expect((await call(banned, "GET", "/api/account")).body.ban).toMatchObject({
      reasons: ["spam"],
      note: null,
      expiresAt: null
    })
    expect((await call(banned, "GET", "/api/account/export")).status).toBe(200)
    expect((await call(banned, "POST", "/api/account/deletion")).status).toBe(200)
    expect((await call(banned, "DELETE", "/api/account/deletion")).status).toBe(200)

    const doomedWorld = await createWorld(banned)
    const doomedCalendar = await createCalendar(doomedWorld.id)
    const doomedEvent = await createEvent(doomedCalendar.id, "Doomed")
    for (const [path, table, id] of [
      ["/api/calendars/events", "calendar_events", doomedEvent.id],
      ["/api/calendars", "calendars", doomedCalendar.id],
      ["/api/worlds", "worlds", doomedWorld.id]
    ] as const) {
      expect((await call(banned, "DELETE", `${path}/${id}`)).status, path).toBeLessThan(300)
      const { count } = await admin
        .from(table)
        .select("id", { count: "exact", head: true })
        .eq("id", id)
      expect(count, path).toBe(0)
    }
  })

  it("ends by itself", async () => {
    await ban(new Date(Date.now() - 1000).toISOString())

    expect(await visibleCalendar(null)).toBe(calendar.id)
    expect((await call(banned, "GET", "/api/account")).body.ban).toBeNull()
    const body = { event: event(), calendarId: calendar.id }
    expect((await call(banned, "POST", "/api/calendars/events/create", body)).status).toBe(200)
  })
})
