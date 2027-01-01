import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { setup } from "@nuxt/test-utils/e2e"
import { ANNOUNCEMENT_ROLES } from "@@/models/Announcement"
import { DEFINITIVE_BAN_ROLES, MODERATOR_ROLES } from "@@/models/Moderation"
import { call } from "../helpers/api"
import {
  addCharacterCategories,
  addEventCategories,
  admin,
  clearModeration,
  createCalendar,
  createCategory,
  createCharacter,
  createCharacterCategory,
  createRelationship,
  createRelationshipMap,
  createEvent,
  createSection,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

interface Page<T> {
  items: T[]
  total: number
  pageSize: number
}

/** Reads a paged list until `found` matches an item: other tests may add rows before ours */
async function findInPages<T>(
  user: TestUser,
  path: (page: number) => string,
  list: (body: Page<T> & { waiting: Page<T>; edited: Page<T> }) => Page<T>,
  found: (item: T) => boolean
): Promise<T | undefined> {
  for (let page = 1; ; page++) {
    const { items, total, pageSize } = list((await call(user, "GET", path(page))).body)
    const item = items.find(found)
    if (item || page * pageSize >= total) return item
  }
}

describe("admin API", async () => {
  await setup({ host: inject("e2eHost") })

  let gm: TestUser
  let reporter: TestUser
  let moderator: TestUser
  let worldId: number
  let calendarId: number
  let draftCalendarId: number
  let eventId: number

  const moderate = (body: Record<string, unknown>) =>
    call(moderator, "POST", "/api/admin/moderate", body)
  const reported = (path: string) =>
    findInPages(
      moderator,
      (page) => `${path}${path.includes("?") ? "&" : "?"}page=${page}`,
      (body) => body,
      (item: { target: string; targetId: number }) =>
        item.target === "event" && item.targetId === eventId
    )
  const queued = (queue: "waiting" | "edited") =>
    findInPages(
      moderator,
      (page) => `/api/admin/validation?page=${page}&editedPage=${page}`,
      (body) => body[queue],
      (item: { id: number }) => item.id === calendarId
    )

  beforeAll(async () => {
    ;[gm, reporter, moderator] = await Promise.all([
      createUser("GM"),
      createUser("Reporter"),
      createUser("Moderator", "moderator")
    ])
    worldId = (await createWorld(gm)).id
    calendarId = (await createCalendar(worldId, "published", { list_on_explore: true })).id
    draftCalendarId = (await createCalendar(worldId, "draft")).id
    eventId = (await createEvent(calendarId, "Win a free campaign")).id

    for (const report of [
      { target: "event", targetId: eventId, reason: "spam" },
      { target: "calendar", targetId: calendarId, reason: "copyright" }
    ]) {
      expect((await call(reporter, "POST", "/api/reports/create", report)).status).toBe(200)
    }
  })

  afterAll(async () => {
    await clearModeration(worldId)
    await Promise.all([deleteUser(gm), deleteUser(reporter), deleteUser(moderator)])
  })

  it("refuses an address that is not valid with 401, once the moderator is known", async () => {
    for (const [path, field, message] of [
      ["calendars/0", "id", "L'identifiant du calendrier est manquant ou mal renseigné."],
      ["accounts/0", "id", "L'identifiant du compte est manquant ou mal renseigné."],
      ["reports/world/0", "id", "Le contenu demandé est mal renseigné."],
      ["reports/planet/1", "target", "Le contenu demandé est mal renseigné."]
    ] as const) {
      const res = await call(moderator, "GET", `/api/admin/${path}`)
      expect(res.status, path).toBe(401)
      expect(res.body.message).toBe(message)
      expect(res.body.data.errors.map((issue: { path: string[] }) => issue.path)).toEqual([[field]])
      expect((await call(gm, "GET", `/api/admin/${path}`)).status, path).toBe(403)
    }
  })

  it("answers 403 to visitors and users who do not moderate", async () => {
    const routes = [
      ["GET", "/api/admin/summary"],
      ["GET", "/api/admin/reports"],
      ["GET", `/api/admin/reports/event/${eventId}`],
      ["GET", "/api/admin/validation"],
      ["GET", `/api/admin/calendars/${calendarId}`],
      ["GET", "/api/admin/hidden"],
      ["GET", "/api/admin/history"],
      ["POST", "/api/admin/moderate"]
    ] as const

    for (const user of [null, gm]) {
      for (const [method, path] of routes) {
        const body =
          method === "POST" ? { target: "event", targetId: eventId, action: "dismiss" } : undefined
        expect((await call(user, method, path, body)).status, `${method} ${path}`).toBe(403)
      }
    }
  })

  it("gives the same roles their rights as the database", async () => {
    const { data, error } = await admin.from("role_permissions").select("role, permission")
    expect(error).toBeNull()
    const rolesWith = (wanted: string) =>
      data!.filter(({ permission }) => permission === wanted).map(({ role }) => role)
    expect(rolesWith("content.moderate").sort()).toEqual([...MODERATOR_ROLES].sort())
    expect(rolesWith("users.ban").sort()).toEqual([...DEFINITIVE_BAN_ROLES].sort())
    expect(rolesWith("announcements.publish").sort()).toEqual([...ANNOUNCEMENT_ROLES].sort())
  })

  it("counts what waits for moderators", async () => {
    const res = await call(moderator, "GET", "/api/admin/summary")
    expect(res.status).toBe(200)
    expect(res.body.openReports).toBeGreaterThanOrEqual(2)
    expect(res.body.openReportItems).toBeGreaterThanOrEqual(2)
    expect(res.body.waitingForReview).toBeGreaterThanOrEqual(1)
    expect(res.body).toMatchObject({
      reviewRequests: expect.any(Number),
      hidden: expect.any(Number)
    })
  })

  it("lists reported items, filtered by type and reason", async () => {
    expect(await reported("/api/admin/reports?target=event,calendar")).toMatchObject({
      title: "Win a free campaign",
      deleted: false,
      calendar: { id: calendarId },
      world: { id: worldId },
      reportCount: 1,
      reasons: [{ reason: "spam", count: 1 }],
      status: "open"
    })
    expect(await reported("/api/admin/reports?reason=copyright")).toBeUndefined()
    expect(await reported("/api/admin/reports?target=world")).toBeUndefined()

    const bad = await call(moderator, "GET", "/api/admin/reports?target=planet")
    expect(bad.status).toBe(401)
  })

  it("shows a reported item, its reports and its history", async () => {
    const res = await call(moderator, "GET", `/api/admin/reports/event/${eventId}`)
    expect(res.status).toBe(200)
    expect(res.body.item).toMatchObject({
      id: eventId,
      title: "Win a free campaign",
      calendar: { id: calendarId, world: { id: worldId, owner: { username: gm.email } } }
    })
    expect(res.body.reports).toEqual([
      expect.objectContaining({
        reason: "spam",
        status: "open",
        snapshot: expect.objectContaining({ title: "Win a free campaign" }),
        reporter: { id: reporter.id, username: reporter.email, profile: { name: null } }
      })
    ])
    expect(res.body.history).toEqual([])
  })

  it("leaves a calendar its owner does not list out of the queue", async () => {
    const list = async (list_on_explore: boolean) => {
      const { error } = await admin
        .from("calendars")
        .update({ list_on_explore })
        .eq("id", calendarId)
      expect(error).toBeNull()
    }
    const detail = async () =>
      (await call(moderator, "GET", `/api/admin/calendars/${calendarId}`)).body.calendar

    expect(await detail()).toMatchObject({ listOnExplore: true })
    await list(false)
    try {
      expect(await queued("waiting")).toBeUndefined()
      expect(await detail()).toMatchObject({ id: calendarId, listOnExplore: false })
    } finally {
      await list(true)
    }
  })

  it("queues the calendar for review, with the reports on it and its events", async () => {
    expect(await queued("waiting")).toMatchObject({
      reviewStatus: "pending",
      editedSinceReview: false,
      eventNb: 1,
      world: { id: worldId, owner: { username: gm.email } },
      openReports: { world: 0, calendar: 1, events: 1 }
    })

    const res = await call(moderator, "GET", `/api/admin/calendars/${calendarId}`)
    expect(res.status).toBe(200)
    expect(res.body.calendar).toMatchObject({ id: calendarId, world: { id: worldId } })
    expect(res.body.events.map((e: { id: number }) => e.id)).toEqual([eventId])
    expect(res.body.openReports).toEqual({
      world: [],
      calendar: [{ reason: "copyright", count: 1 }],
      events: 1
    })
    expect(res.body.lastDecision).toBeNull()
  })

  it("refuses a decision without its note, or not allowed on the item", async () => {
    const noNote = await moderate({
      target: "event",
      targetId: eventId,
      action: "hide",
      note: "<p></p>"
    })
    expect(noNote.status).toBe(401)
    expect(noNote.body.data.errors).toEqual([
      { path: ["note"], code: "note_required", message: expect.any(String) }
    ])

    const approveWorld = await moderate({ target: "world", targetId: worldId, action: "approve" })
    expect(approveWorld.status).toBe(401)
    expect(approveWorld.body.data.errors[0].code).toBe("action_not_allowed")

    const draft = await moderate({
      target: "calendar",
      targetId: draftCalendarId,
      action: "hide",
      note: "<p>Hidden</p>"
    })
    expect(draft.status).toBe(401)
    expect(draft.body.data.errors[0].code).toBe("target_not_found")
  })

  it("hides an event, then shows the owner's review request", async () => {
    const hidden = await moderate({
      target: "event",
      targetId: eventId,
      action: "hide",
      note: "<p>Spam</p>"
    })
    expect(hidden.status).toBe(200)
    expect(hidden.body).toMatchObject({ action: "hide", target: "event", targetId: eventId })

    expect(await reported("/api/admin/reports")).toBeUndefined()
    expect(await reported("/api/admin/reports?status=resolved")).toMatchObject({
      status: "resolved"
    })

    const takenDown = await findInPages(
      moderator,
      (page) => `/api/admin/hidden?page=${page}`,
      (body) => body,
      (item: { target: string; targetId: number }) =>
        item.target === "event" && item.targetId === eventId
    )
    expect(takenDown).toMatchObject({
      title: "Win a free campaign",
      calendar: { id: calendarId },
      world: { id: worldId },
      moderation: { note: "<p>Spam</p>", hiddenAt: expect.any(String) },
      hiddenBy: moderator.email
    })

    const request = await call(gm, "POST", "/api/moderation/request-review", {
      target: "event",
      targetId: eventId
    })
    expect(request.status).toBe(200)

    const requests = (await call(moderator, "GET", "/api/admin/validation")).body.requests
    expect(
      requests.find(
        (r: { target: string; targetId: number }) => r.target === "event" && r.targetId === eventId
      )
    ).toMatchObject({
      title: "Win a free campaign",
      decidedBy: moderator.email,
      editedSinceDecision: false,
      moderation: { reviewRequestedAt: expect.any(String) }
    })

    expect((await moderate({ target: "event", targetId: eventId, action: "restore" })).status).toBe(
      200
    )

    const detail = await call(moderator, "GET", `/api/admin/reports/event/${eventId}`)
    expect(detail.body.history[0]).toMatchObject({
      action: "restore",
      actor: { id: moderator.id, username: moderator.email }
    })
  })

  it("approves a calendar, and queues it again once edited", async () => {
    expect(
      (await moderate({ target: "calendar", targetId: calendarId, action: "approve" })).status
    ).toBe(200)
    expect(await queued("waiting")).toBeUndefined()
    expect(await queued("edited")).toBeUndefined()

    await createEvent(calendarId, "Added after the review")
    expect(await queued("edited")).toMatchObject({
      reviewStatus: "approved",
      editedSinceReview: true
    })
    expect(await queued("waiting")).toBeUndefined()

    const review = await call(moderator, "GET", `/api/admin/calendars/${calendarId}`)
    expect(review.body.lastDecision).toMatchObject({
      action: "approve",
      actor: { id: moderator.id, username: moderator.email }
    })

    const history = (await call(moderator, "GET", "/api/admin/history")).body
    expect(history.items.slice(0, 3)).toEqual([
      expect.objectContaining({
        action: "approve",
        calendar: expect.objectContaining({ id: calendarId }),
        actor: { id: moderator.id, username: moderator.email, profile: { name: null } }
      }),
      expect.objectContaining({
        action: "restore",
        event: { id: eventId, title: "Win a free campaign" }
      }),
      expect.objectContaining({
        action: "request_review",
        actor: expect.objectContaining({ username: gm.email })
      })
    ])
  })

  it("queues an approved calendar again once one of its months is renamed", async () => {
    expect(
      (await moderate({ target: "calendar", targetId: calendarId, action: "approve" })).status
    ).toBe(200)
    expect(await queued("edited")).toBeUndefined()

    const { data: month } = await admin
      .from("calendar_months")
      .select("id, days")
      .eq("calendar_id", calendarId)
      .eq("position", 0)
      .single()
    const renamed = await call(gm, "PATCH", `/api/calendars/months/${month!.id}`, {
      name: "Renamed after the review",
      days: month!.days
    })
    expect(renamed.status).toBe(200)

    expect(await queued("edited")).toMatchObject({
      reviewStatus: "approved",
      editedSinceReview: true
    })
  })

  it("answers empty pages past the end of the validation queues", async () => {
    const path = "/api/admin/validation?page=99999&editedPage=88888"
    const { status, body } = await call(moderator, "GET", path)
    expect(status).toBe(200)
    expect(body.waiting).toEqual({
      items: [],
      total: expect.any(Number),
      page: 99999,
      pageSize: 20
    })
    expect(body.edited).toMatchObject({ items: [], page: 88888 })
    expect(body.edited.total).toBeGreaterThan(0)
  })

  it("answers an empty page past the end of the history", async () => {
    const { status, body } = await call(moderator, "GET", "/api/admin/history?page=99999")
    expect(status).toBe(200)
    expect(body).toEqual({ items: [], total: expect.any(Number), page: 99999, pageSize: 20 })
    expect(body.total).toBeGreaterThan(0)
  })

  it("moderates a character, without its secrets", async () => {
    const birth = { day: 3, month: 1, year: 1180 }
    const { id, short_id } = await createCharacter(worldId, "Ilse Varn", {
      pronouns: "en:she/her, fr:elle",
      calendar_id: calendarId,
      birth
    })
    const story = await createSection(id, "Story", { content: "<p>Born at sea.</p>" })
    await createSection(id, "Plot", { content: "<p>She is the traitor.</p>", hidden: true })
    const { error } = await admin
      .from("character_hidden_dates")
      .insert({ character_id: id, death: { day: 12, month: 2, year: 1241 } })
    expect(error).toBeNull()
    const [mira, spy, crew] = await Promise.all([
      createCharacter(worldId, "Mira Varn"),
      createCharacter(worldId, "Unseen Spy", { hidden: true }),
      createCharacterCategory(worldId, "Crew")
    ])
    const sister = await createRelationship(id, { characterId: mira.id }, "little sister")
    await createRelationship(id, { categoryId: crew.id }, "captain")
    const [siege, ambush] = await Promise.all([
      createEvent(calendarId, "Siege"),
      createEvent(calendarId, "Unseen ambush", undefined, { hidden: true })
    ])
    await createRelationship(id, { eventId: siege.id }, "wounded")
    await createRelationship(id, { eventId: ambush.id }, "handler")
    await createRelationship(id, { characterId: mira.id }, "secret informant", { hidden: true })
    await createRelationship(id, { characterId: spy.id }, "handler")
    const shownRelationships = [
      { name: "little sister", target: "Mira Varn" },
      { name: "captain", target: "Crew" },
      { name: "wounded", target: "Siege" }
    ]
    const isCharacter = (item: { target: string; targetId: number }) =>
      item.target === "character" && item.targetId === id
    const find = (path: string) =>
      findInPages(
        moderator,
        (page) => `${path}${path.includes("?") ? "&" : "?"}page=${page}`,
        (body) => body,
        isCharacter
      )
    const detail = async () => {
      const { status, body } = await call(moderator, "GET", `/api/admin/reports/character/${id}`)
      expect(status).toBe(200)
      expect(JSON.stringify(body)).not.toMatch(
        /Plot|traitor|1241|hidden_?(birth|death|dates)|informant|Unseen|handler/i
      )
      return body
    }
    const listed = async () => {
      const { worlds } = (await call(moderator, "GET", `/api/admin/accounts/${gm.id}`)).body
      return worlds.find((world: { id: number }) => world.id === worldId)
    }
    const request = async () =>
      (await call(moderator, "GET", "/api/admin/validation")).body.requests.find(isCharacter)
    const summary = async () => (await call(moderator, "GET", "/api/admin/summary")).body
    const visibleId = async () =>
      (await call(null, "GET", `/api/characters/query?shortId=${short_id}`)).body.data?.id

    const report = { target: "character", targetId: id, reason: "spam" }
    expect((await call(reporter, "POST", "/api/reports/create", report)).status).toBe(200)
    expect(await find("/api/admin/reports?target=character")).toMatchObject({
      title: "Ilse Varn",
      deleted: false,
      calendar: null,
      world: { id: worldId },
      status: "open"
    })
    expect(await detail()).toMatchObject({
      item: {
        shortId: short_id,
        name: "Ilse Varn",
        pronouns: "en:she/her, fr:elle",
        birth,
        death: null,
        sections: [{ id: story.id, title: "Story", content: "<p>Born at sea.</p>" }],
        relationships: shownRelationships,
        calendar: { id: calendarId, months: expect.any(Array) },
        world: { id: worldId, owner: { username: gm.email } },
        moderation: null
      },
      reports: [
        {
          snapshot: {
            name: "Ilse Varn",
            pronouns: "en:she/her, fr:elle",
            sections: [{ title: "Story" }],
            relationships: shownRelationships
          }
        }
      ],
      history: []
    })

    await admin.from("character_relationships").update({ name: "rival" }).eq("id", sister.id)
    expect(await detail()).toMatchObject({
      item: {
        relationships: [{ name: "rival", target: "Mira Varn" }, ...shownRelationships.slice(1)]
      },
      reports: [{ snapshot: { relationships: shownRelationships } }]
    })

    expect(await visibleId()).toBe(id)
    const hidden = await moderate({ ...report, action: "hide", note: "<p>Spam</p>" })
    expect(hidden.body).toMatchObject({ action: "hide", target: "character", targetId: id })
    expect(await visibleId()).toBeUndefined()
    expect((await summary()).hidden).toBeGreaterThanOrEqual(1)
    expect(await find("/api/admin/hidden")).toMatchObject({
      title: "Ilse Varn",
      shortId: short_id,
      owner: gm.email,
      world: { id: worldId },
      moderation: { note: "<p>Spam</p>" },
      hiddenBy: moderator.email
    })
    expect(await listed()).toMatchObject({
      characters: [
        { id, name: "Ilse Varn", moderation: { hiddenAt: expect.any(String) } },
        { name: "Mira Varn", moderation: null }
      ],
      characterNb: 2
    })

    const ask = { target: "character", targetId: id }
    expect((await call(gm, "POST", "/api/moderation/request-review", ask)).status).toBe(200)
    expect((await summary()).reviewRequests).toBeGreaterThanOrEqual(1)
    expect(await request()).toMatchObject({
      title: "Ilse Varn",
      world: { id: worldId },
      decidedBy: moderator.email,
      editedSinceDecision: false
    })
    const section = { title: "Story", content: "<p>Born at sea.</p>", hidden: true }
    expect((await call(gm, "PATCH", `/api/characters/sections/${story.id}`, section)).status).toBe(
      200
    )
    expect(await request()).toMatchObject({ editedSinceDecision: true })

    expect((await moderate({ ...ask, action: "restore" })).status).toBe(200)
    expect(await request()).toBeUndefined()
    expect(await visibleId()).toBe(id)
    const history = (await call(moderator, "GET", "/api/admin/history")).body.items
    expect(history.find(isCharacter)).toMatchObject({
      action: "restore",
      character: { id, name: "Ilse Varn" }
    })
  })

  it("lists the public maps of an account's published worlds, never the private ones", async () => {
    const [world, draft] = await Promise.all([createWorld(gm), createWorld(gm, "draft")])
    const [map] = await Promise.all([
      createRelationshipMap(world.id, "Crew"),
      createRelationshipMap(world.id, "Secret crew", [], { hidden: true }),
      createRelationshipMap(draft.id, "Draft crew")
    ])
    const { body } = await call(moderator, "GET", `/api/admin/accounts/${gm.id}`)
    expect(body.worlds.find(({ id }: { id: number }) => id === world.id).maps).toEqual([
      { id: map.id, shortId: map.short_id, name: "Crew" }
    ])
    expect(JSON.stringify(body)).not.toMatch(/Secret crew|Draft crew/)
    await admin.from("worlds").delete().in("id", [world.id, draft.id])
  })

  it("shows a moderator an event without its secret categories", async () => {
    const calendar = await createCalendar(worldId)
    const [war, feast, plot, notes] = await Promise.all([
      createCategory(calendar.id, "War"),
      createCategory(calendar.id, "Feast"),
      createCategory(calendar.id, "Plot"),
      createCategory(calendar.id, "Notes", "black", true)
    ])
    const [raid] = await Promise.all([
      createEvent(calendar.id, "Raid", undefined, {
        categoryIds: [war.id, feast.id, plot.id, notes.id],
        secretCategoryIds: [plot.id, notes.id]
      }),
      createEvent(calendar.id, "Unseen", undefined, { categoryIds: [feast.id, notes.id] })
    ])
    const report = { target: "event", targetId: raid.id, reason: "spam" }
    expect((await call(reporter, "POST", "/api/reports/create", report)).status).toBe(200)

    const [detail, review, read] = await Promise.all([
      call(moderator, "GET", `/api/admin/reports/event/${raid.id}`),
      call(moderator, "GET", `/api/admin/calendars/${calendar.id}`),
      call(moderator, "GET", `/api/calendars/query?id=${calendar.id}&full=true`)
    ])
    const sent = { category: { name: "War" }, secondaryCategories: [{ name: "Feast" }] }
    expect(detail.body.item).toMatchObject({ id: raid.id, ...sent })
    expect(review.body.events).toMatchObject([{ id: raid.id, ...sent }])
    expect(read.body.data.events).toMatchObject([{ id: raid.id, ...sent }])
    for (const { body } of [detail, review, read]) {
      expect(JSON.stringify(body)).not.toMatch(/secret|categoryLinks|Plot|Notes|Unseen/)
    }

    await addEventCategories(raid.id, [(await createCategory(calendar.id, "Late", "red", true)).id])
    const hidden = await call(moderator, "GET", `/api/admin/reports/event/${raid.id}`)
    expect(hidden.body.item).toMatchObject({ id: raid.id, title: "Raid" })
    expect(JSON.stringify(hidden.body)).not.toMatch(/secret|Plot|Notes|Late/)
    await admin.from("calendars").delete().eq("id", calendar.id)
  })

  it("lists a reported character of a private category as private, without the category", async () => {
    const [open, unseen, secret] = await Promise.all([
      createCharacterCategory(worldId, "Sailors"),
      createCharacterCategory(worldId, "Rebels"),
      createCharacterCategory(worldId, "Traitors", { hidden: true })
    ])
    const { id } = await createCharacter(worldId, "Hask", { categoryIds: [open.id] })
    const report = { target: "character", targetId: id, reason: "spam" }
    expect((await call(reporter, "POST", "/api/reports/create", report)).status).toBe(200)
    const listed = async () => {
      const { worlds } = (await call(moderator, "GET", `/api/admin/accounts/${gm.id}`)).body
      return worlds
        .find((world: { id: number }) => world.id === worldId)
        .characters.find((character: { id: number }) => character.id === id)
    }
    const hask = { id, shortId: expect.any(String), name: "Hask", moderation: null }
    expect(await listed()).toEqual({ ...hask, hidden: false })

    await addCharacterCategories(id, [unseen.id], [unseen.id])
    expect(await listed()).toEqual({ ...hask, hidden: false })

    await addCharacterCategories(id, [secret.id])
    expect(await listed()).toEqual({ ...hask, hidden: true })
    const read = await call(moderator, "GET", `/api/characters/query?id=${id}`)
    expect(read.body.data.categories.map(({ name }: { name: string }) => name)).toEqual(["Sailors"])
    await admin.from("characters").delete().eq("id", id)
  })

  it("lists a reported character of a public category as public, even in a world made private", async () => {
    const world = await createWorld(gm)
    const [open, unseen] = await Promise.all([
      createCharacterCategory(world.id, "Sailors"),
      createCharacterCategory(world.id, "Traitors", { hidden: true })
    ])
    const [sailor, traitor] = await Promise.all([
      createCharacter(world.id, "Hask", { categoryIds: [open.id] }),
      createCharacter(world.id, "Orla", { categoryIds: [open.id] })
    ])
    for (const [target, targetId] of [
      ["world", world.id],
      ["character", sailor.id],
      ["character", traitor.id]
    ]) {
      const report = { target, targetId, reason: "spam" }
      expect((await call(reporter, "POST", "/api/reports/create", report)).status).toBe(200)
    }
    await addCharacterCategories(traitor.id, [unseen.id])
    await admin.from("worlds").update({ state: "draft" }).eq("id", world.id)

    const { worlds } = (await call(moderator, "GET", `/api/admin/accounts/${gm.id}`)).body
    const { characters } = worlds.find(({ id }: { id: number }) => id === world.id)
    const shown = characters.map(({ name, hidden }: { name: string; hidden: boolean }) => [
      name,
      hidden
    ])
    expect(Object.fromEntries(shown)).toEqual({ Hask: false, Orla: true })
    await clearModeration(world.id)
    await admin.from("worlds").delete().eq("id", world.id)
  })

  it("lets no moderator edit someone's character", async () => {
    const { id } = await createCharacter(worldId, "Ilse Varn")
    const section = await createSection(id, "Story")
    const details = {
      name: "Moderated",
      description: null,
      hidden: false,
      calendarId: null,
      birth: null,
      death: null,
      hiddenBirth: false,
      hiddenDeath: false,
      wiki: null
    }
    const text = { title: "Moderated", content: "", hidden: false }
    for (const [method, path, body] of [
      ["PATCH", `/api/characters/${id}`, details],
      ["POST", `/api/characters/${id}/sections`, text],
      ["PATCH", `/api/characters/sections/${section.id}`, text],
      ["DELETE", `/api/characters/sections/${section.id}`, undefined],
      ["DELETE", `/api/characters/${id}`, undefined]
    ] as const) {
      await call(moderator, method, path, body)
    }
    const { data } = await call(null, "GET", `/api/characters/query?id=${id}`).then((r) => r.body)
    expect(data).toMatchObject({ name: "Ilse Varn", sections: [{ title: "Story" }] })
  })
})
