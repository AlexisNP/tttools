import { globSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { setup } from "@nuxt/test-utils/e2e"
import type { AdminPage, ModeratedAccount } from "@@/models/Moderation"
import { call } from "../helpers/api"
import {
  admin,
  createCalendar,
  createCharacter,
  createCharacterCategory,
  createEvent,
  createRelationship,
  createRelationshipMap,
  createSection,
  createUser,
  createWorld,
  deleteUser,
  today,
  uid,
  type TestUser
} from "../helpers/supabase"

const ALLOWED = [
  "DELETE /api/account/deletion",
  "DELETE /api/calendars/[id]",
  "DELETE /api/calendars/[id]/events",
  "DELETE /api/calendars/events/[id]",
  "DELETE /api/characters/[id]",
  "DELETE /api/characters/relationships/[id]",
  "DELETE /api/characters/sections/[id]",
  "DELETE /api/maps/[id]",
  "DELETE /api/worlds/[id]",
  "POST /api/account/deletion"
]
const MODERATORS_ONLY = [
  "DELETE /api/admin/announcement/[id]",
  "POST /api/admin/accounts/ban",
  "POST /api/admin/accounts/moderate",
  "POST /api/admin/accounts/unban",
  "POST /api/admin/moderate",
  "PUT /api/admin/announcement"
]

function writeRoutes() {
  const cwd = fileURLToPath(new URL("../../..", import.meta.url))
  return globSync("{server,layers/*/server}/{api,routes}/**/*.ts", { cwd })
    .map((file) => {
      const [, path, method = "any"] = file.match(
        /server\/(?:routes\/)?(.*?)(?:\.(get|head|post|put|patch|delete))?\.ts$/
      )!
      return `${method.toUpperCase()} /${path!.replace(/\/index$/, "")}`
    })
    .filter((route) => !/^(GET|HEAD) /.test(route))
    .sort()
}

describe("banned accounts in the API", async () => {
  await setup({ host: inject("e2eHost") })

  let banned: TestUser
  let other: TestUser
  let world: { id: number; name: string }
  let calendar: { id: number; short_id: string; name: string }
  let eventId: number
  let monthId: number
  let characterId: number
  let sectionId: number
  let categoryId: number
  let relationshipId: number
  let mapId: number

  const visibleCalendar = async (user: TestUser | null) =>
    (await call(user, "GET", `/api/calendars/query?shortId=${calendar.short_id}`)).body.data?.id
  const event = () => ({ title: "New event", startDate: today })
  const month = () => ({ name: "Quarto", days: 30, position: 3, calendar_id: calendar.id })
  const character = () => ({
    name: "New character",
    description: null,
    hidden: false,
    calendarId: null,
    birth: null,
    death: null,
    hiddenBirth: false,
    hiddenDeath: false,
    wiki: null
  })
  const section = () => ({ title: "New section", content: "", hidden: false })
  const relationship = () => ({
    target: { type: "category", id: categoryId },
    name: "New relationship",
    hidden: false
  })
  const newWorld = (user: TestUser) => ({ name: "New world", gmId: user.id })

  function writes(): [route: string, body?: unknown, id?: number][] {
    return [
      ["POST /api/worlds/create", newWorld(banned)],
      ["PATCH /api/worlds/[id]", newWorld(banned), world.id],
      ["POST /api/worlds/[id]/banner", undefined, world.id],
      ["DELETE /api/worlds/[id]/banner", undefined, world.id],
      ["PATCH /api/worlds/[id]/main-calendar", { calendarId: calendar.id }, world.id],
      ["POST /api/calendars/create", { name: "New calendar", worldId: world.id }],
      ["PATCH /api/calendars/[id]", { name: "Renamed", worldId: world.id }, calendar.id],
      [
        "PATCH /api/calendars/[id]/events",
        { ids: [eventId], changes: { hidden: true } },
        calendar.id
      ],
      ["POST /api/calendars/events/create", { event: event(), calendarId: calendar.id }],
      ["PATCH /api/calendars/events/[id]", { event: event(), calendarId: calendar.id }, eventId],
      ["POST /api/calendars/months/create", month()],
      ["PATCH /api/calendars/months/[id]", month(), monthId],
      ["DELETE /api/calendars/months/[id]", undefined, monthId],
      ["POST /api/characters/create", { ...character(), worldId: world.id }],
      ["PUT /api/worlds/[id]/character-categories", { categories: [] }, world.id],
      [
        "PATCH /api/worlds/[id]/characters",
        { ids: [characterId], changes: { hidden: true } },
        world.id
      ],
      [
        "POST /api/worlds/[id]/characters",
        {
          categories: [],
          characters: [{ ...character(), categories: [], sections: [], relationships: [] }]
        },
        world.id
      ],
      ["PATCH /api/characters/[id]", character(), characterId],
      ["POST /api/characters/[id]/portrait", undefined, characterId],
      ["DELETE /api/characters/[id]/portrait", undefined, characterId],
      ["POST /api/characters/[id]/sections", section(), characterId],
      ["PATCH /api/characters/[id]/sections/order", { ids: [sectionId] }, characterId],
      ["PATCH /api/characters/sections/[id]", section(), sectionId],
      ["POST /api/characters/[id]/relationships", relationship(), characterId],
      ["PATCH /api/characters/relationships/[id]", relationship(), relationshipId],
      ["POST /api/maps/create", { name: "New map", hidden: false, worldId: world.id }],
      ["PATCH /api/maps/[id]", { name: "Renamed", hidden: false }, mapId],
      ["PUT /api/maps/[id]/items", { items: [] }, mapId],
      ["PATCH /api/account/profile", { name: "New name" }],
      ["POST /api/reports/create", { target: "world", targetId: world.id, reason: "spam" }],
      ["POST /api/moderation/request-review", { target: "world", targetId: world.id }]
    ]
  }

  function callRoute(user: TestUser | null, [route, body, id]: ReturnType<typeof writes>[number]) {
    const [method, path] = route.split(" ") as [string, string]
    return call(user, method, path.replace("[id]", String(id)), body)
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
    categoryId = (await createCharacterCategory(world.id, "Old crew")).id
    eventId = (await createEvent(calendar.id, "Old event")).id
    characterId = (await createCharacter(world.id, "Old character")).id
    sectionId = (await createSection(characterId, "Old section")).id
    relationshipId = (await createRelationship(characterId, { categoryId }, "Old relationship")).id
    mapId = (await createRelationshipMap(world.id, "Old map", [{ characterId }])).id
    const { data } = await admin
      .from("calendar_months")
      .select("id")
      .eq("calendar_id", calendar.id)
      .eq("position", 2)
      .single()
    monthId = data!.id
  })

  afterAll(() => Promise.all([banned, other].map(deleteUser)))

  it("knows every route that writes", () => {
    const expected = [...writes().map(([route]) => route), ...ALLOWED, ...MODERATORS_ONLY]
    expect(writeRoutes()).toEqual(expected.sort())
  })

  it("keeps the moderators' routes from everyone else", async () => {
    for (const route of MODERATORS_ONLY) {
      expect((await callRoute(banned, [route, {}])).status, route).toBe(403)
    }
  })

  it("refuses visitors, and tells them nothing about bans", async () => {
    for (const write of writes()) {
      const res = await callRoute(null, write)
      expect(res.status, write[0]).toBe(403)
      expect(JSON.stringify(res.body), write[0]).not.toContain("account_banned")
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

    for (const write of writes()) {
      const res = await callRoute(banned, write)
      expect(res.status, write[0]).toBe(403)
      expect(res.body.data.errors, write[0]).toEqual([
        { path: [], code: "account_banned", message: expect.any(String) }
      ])
    }

    const { data } = await admin
      .from("worlds")
      .select(
        "name, calendars (name, calendar_months (name), calendar_events (title)), characters (name, hidden, character_sections (title), character_relationships!character_id (name)), character_categories (name), relationship_maps (name, relationship_map_items (character_id))"
      )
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
        ],
        characters: [
          {
            name: "Old character",
            hidden: false,
            character_sections: [{ title: "Old section" }],
            character_relationships: [{ name: "Old relationship" }]
          }
        ],
        character_categories: [{ name: "Old crew" }],
        relationship_maps: [
          { name: "Old map", relationship_map_items: [{ character_id: characterId }] }
        ]
      }
    ])
  })

  it("hides the calendar from others, not from its owner", async () => {
    expect(await visibleCalendar(null)).toBeUndefined()
    expect(await visibleCalendar(other)).toBeUndefined()
    expect(await visibleCalendar(banned)).toBe(calendar.id)
  })

  it("hides the character from others, not from its owner", async () => {
    const seen = async (user: TestUser | null) =>
      (await call(user, "GET", `/api/characters/query?id=${characterId}`)).body.data?.id
    expect(await seen(null)).toBeUndefined()
    expect(await seen(other)).toBeUndefined()
    expect(await seen(banned)).toBe(characterId)
  })

  it("hides the map from others, not from its owner", async () => {
    const seen = async (user: TestUser | null) =>
      (await call(user, "GET", `/api/maps/query?id=${mapId}`)).body.data?.id
    expect(await seen(null)).toBeUndefined()
    expect(await seen(other)).toBeUndefined()
    expect(await seen(banned)).toBe(mapId)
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
    const doomedEvents = [
      (await createEvent(doomedCalendar.id, "Doomed too")).id,
      (await createEvent(doomedCalendar.id, "Doomed as well")).id
    ]
    const bulkDeletion = await call(
      banned,
      "DELETE",
      `/api/calendars/${doomedCalendar.id}/events`,
      {
        ids: doomedEvents
      }
    )
    expect(bulkDeletion.body).toEqual({ deleted: 2 })
    const doomedCharacter = await createCharacter(doomedWorld.id, "Doomed")
    const doomedSection = await createSection(doomedCharacter.id, "Doomed")
    const doomedRelationship = await createRelationship(
      doomedCharacter.id,
      { characterId },
      "Doomed"
    )
    const doomedMap = await createRelationshipMap(doomedWorld.id, "Doomed")
    for (const [path, table, id] of [
      ["/api/calendars/events", "calendar_events", doomedEvent.id],
      ["/api/calendars", "calendars", doomedCalendar.id],
      ["/api/characters/sections", "character_sections", doomedSection.id],
      ["/api/characters/relationships", "character_relationships", doomedRelationship.id],
      ["/api/characters", "characters", doomedCharacter.id],
      ["/api/maps", "relationship_maps", doomedMap.id],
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

  describe("the moderators' side", () => {
    const UNKNOWN = "00000000-0000-4000-8000-000000000000"
    const note = "<p>Three events insult a player.</p>"
    const name = `Ash_100% ${uid()}`

    let person: TestUser
    let moderator: TestUser
    let boss: TestUser
    let calendarId: number

    const banFor = (days: unknown, overrides: object = {}, by = moderator) =>
      call(by, "POST", "/api/admin/accounts/ban", {
        accountId: person.id,
        reasons: ["insults"],
        days,
        note,
        ...overrides
      })
    const lift = (by = moderator, accountId = person.id) =>
      call(by, "POST", "/api/admin/accounts/unban", { accountId })
    const list = async (query = ""): Promise<AdminPage<ModeratedAccount>> =>
      (await call(moderator, "GET", `/api/admin/accounts${query}`)).body
    const search = async (q: string, status = "all") =>
      (await list(`?status=${status}&q=${encodeURIComponent(q)}`)).items.map(({ id }) => id)
    const listedAsBanned = async () =>
      (await list("?status=banned")).items.some(({ id }) => id === person.id)
    const account = async () =>
      (await call(moderator, "GET", `/api/admin/accounts/${person.id}`)).body
    const errors = (res: { body: { data: { errors: { path: unknown[]; code: string }[] } } }) =>
      res.body.data.errors.map(({ path, code }) => [path.join("."), code])

    async function isExplored(user: TestUser | null) {
      const { data } = (await call(user, "GET", "/api/calendars/query?listed=true")).body
      return data.some(({ id }: { id: number }) => id === calendarId)
    }

    async function isQueued() {
      for (let page = 1; ; page++) {
        const { edited } = (
          await call(moderator, "GET", `/api/admin/validation?editedPage=${page}`)
        ).body
        if (edited.items.some(({ id }: { id: number }) => id === calendarId)) return true
        if (page * edited.pageSize >= edited.total) return false
      }
    }

    beforeAll(async () => {
      ;[person, moderator, boss] = await Promise.all([
        createUser("Person"),
        createUser("Moderator", "moderator"),
        createUser("Boss", "admin")
      ])
      calendarId = (await createCalendar((await createWorld(person)).id)).id
      await createEvent(calendarId, "Edited since the review")
      for (const { error } of await Promise.all([
        admin
          .from("calendars")
          .update({
            list_on_explore: true,
            review_status: "approved",
            reviewed_at: "2020-01-01T00:00:00Z"
          })
          .eq("id", calendarId),
        admin.from("profiles").update({ name }).eq("user_id", person.id)
      ])) {
        expect(error).toBeNull()
      }
    })

    afterAll(() => Promise.all([person, moderator, boss].map(deleteUser)))

    it("is closed to visitors and users", async () => {
      for (const user of [null, person]) {
        for (const [method, path, body] of [
          ["GET", "/api/admin/accounts"],
          ["GET", `/api/admin/accounts?q=${person.email}`],
          ["POST", "/api/admin/accounts/ban", { accountId: other.id, reasons: ["spam"], days: 1 }],
          ["POST", "/api/admin/accounts/unban", { accountId: other.id }]
        ] as const) {
          const res = await call(user, method, path, body)
          expect(res.status, `${method} ${path}`).toBe(403)
        }
      }
    })

    it("finds an account by its e-mail address or its public name", async () => {
      expect(await search(person.email)).toEqual([person.id])
      expect(await search(person.email.toUpperCase().slice(0, -4))).toEqual([person.id])
      expect(await search(`  ${name.toLowerCase()} `)).toEqual([person.id])
      expect((await list(`?q=${person.email}`)).items).toEqual([
        { id: person.id, username: person.email, profile: { name }, ban: null }
      ])
      expect(await list(`?q=${encodeURIComponent(name)}`)).toEqual({
        items: [{ id: person.id, username: person.email, profile: { name }, ban: null }],
        total: 1,
        page: 1,
        pageSize: 20
      })
    })

    it("takes the signs of a search as they are", async () => {
      expect(await search(name.slice(0, 8))).toContain(person.id)
      expect(await search(name.replace("_", "x"))).toEqual([])
      expect(await search(name.replace("_", "%"))).toEqual([])
      for (const odd of ["%%%", "___", 'a"b,c', "a),id.not.is.null,(b", "a\\b\\"]) {
        expect(await search(odd), odd).toEqual([])
      }
    })

    it("asks for 3 characters at least", async () => {
      const short = await call(moderator, "GET", "/api/admin/accounts?q=ab")
      expect(short.status).toBe(401)
      expect(errors(short)).toEqual([["q", "too_small"]])
      expect((await call(moderator, "GET", "/api/admin/accounts?q=%20")).status).toBe(200)
    })

    it("refuses an unknown status", async () => {
      const res = await call(moderator, "GET", "/api/admin/accounts?status=closed")
      expect(res.status).toBe(401)
      expect(errors(res)).toEqual([["status", "invalid_value"]])
    })

    it("lists every account in pages, the banned ones first", async () => {
      const batch = `e2e-list-${uid()}`
      const created = await Promise.all(
        Array.from({ length: 22 }, async (_, index) => {
          const email = `${batch}-${String(index).padStart(2, "0")}@example.com`
          const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true })
          expect(error).toBeNull()
          return data.user!.id
        })
      )
      try {
        const [ended, ...free] = created
        const [older, newer] = free.splice(-2)
        const now = Date.now()
        const bans = [
          { user_id: ended, created_at: now - 1000, expires_at: now - 500 },
          { user_id: older, created_at: now - 3000, expires_at: null },
          { user_id: newer, created_at: now - 2000, expires_at: now + 86_400_000 }
        ].map(({ user_id, created_at, expires_at }) => ({
          user_id,
          reasons: ["spam"],
          created_at: new Date(created_at).toISOString(),
          expires_at: expires_at && new Date(expires_at).toISOString()
        }))
        expect((await admin.from("account_bans").insert(bans)).error).toBeNull()

        const pages = await Promise.all([1, 2, 3].map((page) => list(`?q=${batch}&page=${page}`)))
        expect(pages.map(({ items }) => items.length)).toEqual([20, 2, 0])
        expect(pages.map(({ total, page }) => [total, page])).toEqual([
          [22, 1],
          [22, 2],
          [22, 3]
        ])
        const items = pages.flatMap((page) => page.items)
        expect(items.map(({ id }) => id)).toEqual([newer, older, ended, ...free])
        expect(items.map(({ ban }) => ban !== null)).toEqual([
          true,
          true,
          ...Array.from({ length: 20 }, () => false)
        ])
        expect(await search(batch, "banned")).toEqual([newer, older])
        expect((await list(`?q=${batch}&status=banned`)).total).toBe(2)

        const everyone = await list()
        const { count } = await admin.from("users").select("id", { count: "exact", head: true })
        expect(everyone.total).toBe(count)
        expect(everyone.items).toHaveLength(20)
        expect(everyone.items.map(({ id }) => id).slice(0, 2)).toEqual([newer, older])
      } finally {
        await Promise.all(created.map((id) => admin.auth.admin.deleteUser(id)))
      }
    })

    it("explains a refused ban", async () => {
      for (const [res, status, expected] of [
        [await banFor(7, { reasons: [] }), 401, ["reasons", "reason_required"]],
        [await banFor(7, { note: "<p></p>" }), 401, ["note", "note_required"]],
        [await banFor(7, { reasons: ["other"] }), 401, ["reasons.0", "invalid_value"]],
        [await banFor(undefined), 401, ["days", "invalid_type"]],
        [await banFor(91), 401, ["days", "too_big"]],
        [await banFor(null), 403, ["", "admins_only"]],
        [await banFor(7, { accountId: UNKNOWN }), 401, ["accountId", "account_not_found"]],
        [await banFor(7, { accountId: boss.id }), 401, ["accountId", "staff_account"]],
        [await banFor(7, { accountId: moderator.id }), 401, ["accountId", "own_account"]],
        [await lift(), 401, ["accountId", "not_banned"]],
        [await lift(moderator, moderator.id), 401, ["accountId", "own_account"]]
      ] as const) {
        expect([res.status, errors(res)]).toEqual([status, [expected]])
      }
      expect((await account()).account).toMatchObject({
        ban: null,
        isStaff: false
      })
    })

    it("bans for a time: the account is listed, its content is gone", async () => {
      expect(await isExplored(moderator)).toBe(true)
      expect(await isQueued()).toBe(true)

      const res = await banFor(7, { reasons: ["transphobia", "insults", "insults"] })
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({
        action: "ban",
        target: "account",
        targetId: null,
        note,
        banReasons: ["insults", "transphobia"]
      })
      const days = (new Date(res.body.banExpiresAt).getTime() - Date.now()) / 86_400_000
      expect(days).toBeGreaterThan(6.9)
      expect(days).toBeLessThanOrEqual(7)

      const ban = {
        reasons: ["insults", "transphobia"],
        note,
        expiresAt: res.body.banExpiresAt,
        createdAt: expect.any(String)
      }
      for (const status of ["all", "banned"]) {
        expect((await list(`?status=${status}`)).items[0]).toEqual({
          id: person.id,
          username: person.email,
          profile: { name },
          ban
        })
      }
      expect((await list(`?q=${person.email}`)).items[0]!.ban).toEqual(ban)
      const detail = await account()
      expect(detail.account.ban).toEqual(ban)
      expect(detail.worlds, "moderators still read its content").toHaveLength(1)
      expect(detail.history[0]).toMatchObject({
        action: "ban",
        banReasons: ["insults", "transphobia"],
        banExpiresAt: res.body.banExpiresAt,
        owner: { id: person.id }
      })

      expect(await isExplored(null)).toBe(false)
      expect(await isExplored(moderator)).toBe(false)
      expect(await isQueued()).toBe(false)
      const profile = await call(other, "GET", `/api/users/${person.id}`)
      expect(errors(profile)).toEqual([["id", "profile_not_found"]])
      expect((await call(person, "GET", "/api/account")).body.ban).toEqual(ban)
    })

    it("keeps the dates of a ban when only its reasons or note change", async () => {
      const { expiresAt, createdAt } = (await account()).account.ban
      const corrected = await banFor(7, { reasons: ["threats"], note: "<p>Corrected</p>" })
      expect(corrected.status).toBe(200)
      expect(corrected.body.banExpiresAt).toBe(expiresAt)
      expect((await account()).account.ban).toEqual({
        reasons: ["threats"],
        note: "<p>Corrected</p>",
        expiresAt,
        createdAt
      })
    })

    it("changes the ban, then lifts it", async () => {
      const changed = await banFor(1, { reasons: ["spam"], note: "<p></p>" })
      expect(changed.body).toMatchObject({ action: "ban", banReasons: ["spam"], note: null })
      expect((await account()).account.ban).toMatchObject({ reasons: ["spam"], note: null })

      const lifted = await lift()
      expect(lifted.status).toBe(200)
      expect(lifted.body).toMatchObject({ action: "unban", banReasons: null, banExpiresAt: null })
      expect((await account()).account.ban).toBeNull()
      expect(await listedAsBanned()).toBe(false)
      expect(await search(person.email)).toEqual([person.id])
      expect(await isExplored(null)).toBe(true)
      expect(await isExplored(moderator)).toBe(true)
      expect(await isQueued()).toBe(true)
    })

    it("leaves definitive bans to admins", async () => {
      const res = await banFor(null, {}, boss)
      expect(res.status).toBe(200)
      expect(res.body.banExpiresAt).toBeNull()

      for (const refused of [await banFor(7), await lift()]) {
        expect([refused.status, errors(refused)]).toEqual([403, [["", "admins_only"]]])
      }
      expect((await account()).account.ban.expiresAt).toBeNull()
      expect((await lift(boss)).status).toBe(200)
    })

    it("does not show a ban that has ended", async () => {
      expect((await banFor(1)).status).toBe(200)
      const { error } = await admin
        .from("account_bans")
        .update({ expires_at: new Date(Date.now() - 1000).toISOString() })
        .eq("user_id", person.id)
      expect(error).toBeNull()

      expect(await listedAsBanned()).toBe(false)
      expect(await search(person.email)).toEqual([person.id])
      expect((await list(`?q=${person.email}`)).items[0]!.ban).toBeNull()
      expect((await account()).account.ban).toBeNull()
    })

    it("lifts the ban of someone who was given a role", async () => {
      expect((await banFor(7)).status).toBe(200)
      const setRole = (role: string) =>
        admin.from("user_roles").update({ role }).eq("user_id", person.id)
      expect((await setRole("moderator")).error).toBeNull()

      expect((await account()).account).toMatchObject({
        isStaff: true,
        hasProfile: false,
        ban: { reasons: expect.any(Array) }
      })
      expect((await lift()).status).toBe(200)
      expect((await account()).account.ban).toBeNull()
      expect((await setRole("user")).error).toBeNull()
    })

    it("knows who has a role", async () => {
      const res = await call(moderator, "GET", `/api/admin/accounts/${boss.id}`)
      expect(res.body.account.isStaff).toBe(true)
    })
  })
})
