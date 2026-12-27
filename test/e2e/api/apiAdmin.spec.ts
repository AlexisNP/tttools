import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { setup } from "@nuxt/test-utils/e2e"
import { ANNOUNCEMENT_ROLES } from "@@/models/Announcement"
import { DEFINITIVE_BAN_ROLES, MODERATOR_ROLES } from "@@/models/Moderation"
import { call } from "../helpers/api"
import {
  admin,
  clearModeration,
  createCalendar,
  createEvent,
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
})
