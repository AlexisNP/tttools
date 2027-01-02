import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest"
import { fetch, setup } from "@nuxt/test-utils/e2e"
import { call } from "../helpers/api"
import {
  admin,
  anonClient,
  bannerFiles,
  createCalendar,
  createCategory,
  createCharacter,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  removeBannerFiles,
  today,
  type TestUser
} from "../helpers/supabase"
import { calendarTemplates } from "#shared/utils/calendar/templates"
import { CALENDAR_EVENTS_MAX, EVENT_DESCRIPTION_MAX } from "@@/models/CalendarEvent"
import { MONTHS_MAX } from "@@/models/CalendarMonth"

/**
 * API contract, as it stands:
 * - invalid bodies/params answer 401 (not 400)
 * - writes refused by RLS answer 500 ("unknown error")
 * - deleting a row you cannot see answers 204, like a real deletion
 * - query routes return the raw Supabase envelope { data, error, … }
 */
/** Sends a banner file as the `banner` field of a multipart body (fetch sets the boundary) */
async function upload(
  user: TestUser | null,
  worldId: number,
  bytes: Uint8Array<ArrayBuffer>,
  type = "image/png",
  field = "banner"
) {
  const form = new FormData()
  form.append(field, new Blob([bytes], { type }), "banner")
  const res = await fetch(`/api/worlds/${worldId}/banner`, {
    method: "POST",
    headers: user ? { cookie: user.cookie } : {},
    body: form
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}

/** A 1 × 1 PNG */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
)

const exists = async (table: string, id: number) =>
  ((await admin.from(table).select("id").eq("id", id)).data ?? []).length === 1

describe("API", async () => {
  await setup({ host: inject("e2eHost") })

  let gm: TestUser
  let other: TestUser

  beforeAll(async () => {
    ;[gm, other] = await Promise.all([createUser("GM"), createUser("Other")])
  })

  afterAll(async () => {
    await Promise.all([deleteUser(gm), deleteUser(other)])
  })

  async function deleteWorlds() {
    const { error } = await admin.from("worlds").delete().eq("gm_id", gm.id)
    if (error) throw error
  }

  it("rejects an id that is not a positive number with 401, on every route that takes one", async () => {
    const world = { name: "Nowhere", gmId: gm.id }
    const month = { name: "Nowhen", days: 3 }
    const event = { event: { title: "Never", startDate: today }, calendarId: 1 }
    const calendar = { name: "None", worldId: 1, today, months: [month] }
    const responses = [
      await call(gm, "PATCH", "/api/worlds/0", world),
      await call(gm, "DELETE", "/api/worlds/0"),
      await upload(gm, 0, PNG),
      await call(gm, "DELETE", "/api/worlds/0/banner"),
      await call(gm, "PATCH", "/api/worlds/0/main-calendar", { calendarId: 1 }),
      await call(gm, "PATCH", "/api/calendars/0", calendar),
      await call(gm, "PATCH", "/api/calendars/0/events", { ids: [1], changes: { hidden: true } }),
      await call(gm, "DELETE", "/api/calendars/0/events", { ids: [1] }),
      await call(gm, "DELETE", "/api/calendars/0"),
      await call(gm, "PATCH", "/api/calendars/months/0", month),
      await call(gm, "DELETE", "/api/calendars/months/0"),
      await call(gm, "PATCH", "/api/calendars/events/0", event),
      await call(gm, "DELETE", "/api/calendars/events/0")
    ]

    for (const res of responses) {
      expect(res.status).toBe(401)
      expect(res.body.data.errors).toEqual([
        { path: ["id"], code: "too_small", message: expect.any(String) }
      ])
    }
  })

  describe("worlds", () => {
    it("lets a GM create, list, rename and delete a world", async () => {
      const created = await call(gm, "POST", "/api/worlds/create", { name: "Léïm II", gmId: gm.id })
      expect(created.status).toBe(200)
      expect(created.body).toMatchObject({ name: "Léïm II", gmId: gm.id, color: "white" })

      const list = await call(gm, "GET", `/api/worlds/query?gmId=${gm.id}`)
      expect(list.body.data.map((w: { name: string }) => w.name)).toContain("Léïm II")

      const renamed = await call(gm, "PATCH", `/api/worlds/${created.body.id}`, {
        name: "Léïm III",
        gmId: gm.id
      })
      expect(renamed.status).toBe(200)

      expect((await call(gm, "DELETE", `/api/worlds/${created.body.id}`)).status).toBe(204)
      expect(await exists("worlds", created.body.id)).toBe(false)
    })

    it("creates a world with the chosen state, a draft by default", async () => {
      for (const [state, saved] of [
        ["published", "published"],
        ["archived", "archived"],
        [undefined, "draft"]
      ]) {
        const created = await call(gm, "POST", "/api/worlds/create", {
          name: "Léïm II",
          gmId: gm.id,
          state
        })
        expect([created.status, created.body.state]).toEqual([200, saved])
      }
    })

    it("saves a world's landscape, and keeps it when the body has none", async () => {
      const body = { name: "Léïm II", gmId: gm.id }
      const drawn = await call(gm, "POST", "/api/worlds/create", { ...body, scene: "camp" })
      expect(drawn.body.scene).toBe("camp")

      const created = await call(gm, "POST", "/api/worlds/create", body)
      expect(created.body.scene).toBe("pines")

      const path = `/api/worlds/${created.body.id}`
      expect((await call(gm, "PATCH", path, { ...body, scene: "tide" })).body.scene).toBe("tide")
      expect((await call(gm, "PATCH", path, body)).body.scene).toBe("tide")

      const refused = await call(gm, "PATCH", path, { ...body, scene: "volcano" })
      expect(refused.status).toBe(401)
      expect(refused.body.data.errors).toEqual([
        { path: ["scene"], code: "invalid_value", message: expect.any(String) }
      ])

      const list = await call(gm, "GET", `/api/worlds/query?id=${created.body.id}`)
      expect(list.body.data.scene).toBe("tide")
      const calendar = await createCalendar(created.body.id)
      for (const query of ["", "&full=true"]) {
        const res = await call(gm, "GET", `/api/calendars/query?id=${calendar.id}${query}`)
        expect(res.body.data.world.scene).toBe("tide")
      }
    })

    it("rejects an invalid body with 401, listing its issues", async () => {
      const res = await call(gm, "POST", "/api/worlds/create", { color: "chartreuse" })

      expect(res.status).toBe(401)
      expect(
        res.body.data.errors.map((e: { path: string[]; code: string }) => [e.path, e.code])
      ).toEqual([
        [["name"], "invalid_type"],
        [["color"], "invalid_value"]
      ])
    })

    it("refuses to create a world for someone else, or as a visitor", async () => {
      expect(
        (await call(other, "POST", "/api/worlds/create", { name: "Stolen", gmId: gm.id })).status
      ).toBe(500)
      expect((await call(null, "POST", "/api/worlds/create", { name: "Anonymous" })).status).toBe(
        403
      )
    })

    it("refuses a world, or a calendar in it, past the limit of 50", async () => {
      const busy = await createUser("Busy GM")
      const errors = [{ path: [], code: "too_many_rows", message: expect.any(String) }]
      try {
        const { data: worlds, error } = await admin
          .from("worlds")
          .insert(Array.from({ length: 50 }, () => ({ name: "World", gm_id: busy.id })))
          .select("id")
        expect(error).toBeNull()
        const worldId = worlds![0]!.id
        const { error: calendarsError } = await admin
          .from("calendars")
          .insert(
            Array.from({ length: 50 }, () => ({ name: "Calendar", world_id: worldId, today }))
          )
        expect(calendarsError).toBeNull()

        const world = await call(busy, "POST", "/api/worlds/create", {
          name: "One too many",
          gmId: busy.id
        })
        expect([world.status, world.body.data.errors]).toEqual([401, errors])

        const calendar = await call(busy, "POST", "/api/calendars/create", {
          name: "One too many",
          worldId,
          today,
          months: [{ name: "Primo", days: 30 }]
        })
        expect([calendar.status, calendar.body.data.errors]).toEqual([401, errors])
      } finally {
        await deleteUser(busy)
      }
    })

    it("lists the issues of an invalid body on an update", async () => {
      const world = await createWorld(gm)

      const res = await call(gm, "PATCH", `/api/worlds/${world.id}`, { name: 3, gmId: gm.id })

      expect(res.status).toBe(401)
      expect(res.body.data.errors).toEqual([
        { path: ["name"], code: "invalid_type", message: expect.any(String) }
      ])
    })

    it("does not let another user rename or delete a world", async () => {
      const world = await createWorld(gm)

      const renamed = await call(other, "PATCH", `/api/worlds/${world.id}`, {
        name: "Hacked",
        gmId: other.id
      })
      expect(renamed.status).toBe(500)

      // Answers like a successful deletion, but nothing is deleted
      expect((await call(other, "DELETE", `/api/worlds/${world.id}`)).status).toBe(204)
      expect(await exists("worlds", world.id)).toBe(true)
    })
  })

  describe("world banners", () => {
    const worldIds: number[] = []
    const world = async () => {
      const created = await createWorld(gm)
      worldIds.push(created.id)
      return created
    }
    afterAll(() => removeBannerFiles(...worldIds))

    it("lets the GM set, replace and remove a banner", async () => {
      const { id } = await world()

      const first = await upload(gm, id, PNG)
      expect(first.status).toBe(200)
      expect(first.body.bannerPath).toMatch(new RegExp(`^${id}/[0-9a-f-]{36}\\.png$`))
      expect(await bannerFiles(id)).toEqual([first.body.bannerPath.split("/")[1]])

      const query = await call(gm, "GET", `/api/worlds/query?id=${id}`)
      expect(query.body.data.bannerPath).toBe(first.body.bannerPath)

      // A new banner is a new file: the old one is deleted
      const second = await upload(gm, id, PNG)
      expect(second.status).toBe(200)
      expect(second.body.bannerPath).not.toBe(first.body.bannerPath)
      expect(await bannerFiles(id)).toEqual([second.body.bannerPath.split("/")[1]])

      const removed = await call(gm, "DELETE", `/api/worlds/${id}/banner`)
      expect(removed.status).toBe(200)
      expect(removed.body.bannerPath).toBeNull()
      expect(await bannerFiles(id)).toEqual([])
    })

    it("lists the banner with the GM's worlds", async () => {
      const { id } = await world()
      const { body } = await upload(gm, id, PNG)

      const list = await call(gm, "GET", `/api/worlds/query?gmId=${gm.id}`)
      expect(list.body.data.find((w: { id: number }) => w.id === id).bannerPath).toBe(
        body.bannerPath
      )
    })

    it("leaves one file after three banners in a row", async () => {
      const { id } = await world()
      let last = ""
      for (let turn = 0; turn < 3; turn++) {
        const res = await upload(gm, id, PNG)
        expect(res.status).toBe(200)
        last = res.body.bannerPath.split("/")[1]
      }
      expect(await bannerFiles(id)).toEqual([last])
    })

    it("holds files sent straight to the storage service to the same names, 3 at most", async () => {
      const { id } = await world()
      const client = anonClient()
      const { error: sessionError } = await client.auth.setSession(gm.session)
      expect(sessionError).toBeNull()
      const send = async (name: string) => {
        const image = new Blob([PNG], { type: "image/png" })
        return (await client.storage.from("world-banners").upload(`${id}/${name}`, image)).error
      }

      for (const name of ["banner.png", `${randomUUID()}.gif`, `sub/${randomUUID()}.png`]) {
        expect(await send(name), name).not.toBeNull()
      }
      expect(await bannerFiles(id)).toEqual([])

      const names = Array.from({ length: 3 }, () => `${randomUUID()}.png`)
      for (const name of names) expect(await send(name)).toBeNull()
      expect((await send(`${randomUUID()}.png`))?.message).toMatch(/row-level security/)
      expect((await bannerFiles(id)).sort()).toEqual(names.sort())
    })

    it("counts the files of deleted worlds in what an account may store", async () => {
      const filler = await createUser("Banner filler")
      const client = anonClient()
      const { error: sessionError } = await client.auth.setSession(filler.session)
      expect(sessionError).toBeNull()
      const send = async (id: number) => {
        const image = new Blob([PNG], { type: "image/png" })
        const path = `${id}/${randomUUID()}.png`
        return (await client.storage.from("world-banners").upload(path, image)).error
      }
      const ids: number[] = []
      try {
        for (let round = 0; round < 5; round++) {
          const worlds = await Promise.all(Array.from({ length: 10 }, () => createWorld(filler)))
          const roundIds = worlds.map(({ id }) => id)
          ids.push(...roundIds)
          for (let file = 0; file < 3; file++) {
            expect(await Promise.all(roundIds.map(send))).toEqual(roundIds.map(() => null))
          }
          expect((await client.from("worlds").delete().in("id", roundIds)).error).toBeNull()
        }

        const { id } = await createWorld(filler)
        ids.push(id)
        expect((await send(id))?.message).toMatch(/row-level security/)
        await removeBannerFiles(ids[0]!)
        expect(await send(id)).toBeNull()
      } finally {
        await removeBannerFiles(...ids)
        await deleteUser(filler)
      }
    })

    it("refuses a banner from another user or a visitor", async () => {
      const { id } = await world()

      expect((await upload(other, id, PNG)).status).toBe(500)
      expect((await upload(null, id, PNG)).status).toBe(403)
      expect(await bannerFiles(id)).toEqual([])
    })

    it("does not let another user remove the banner", async () => {
      const { id } = await world()
      const { body } = await upload(gm, id, PNG)

      expect((await call(other, "DELETE", `/api/worlds/${id}/banner`)).status).toBe(500)
      expect(await bannerFiles(id)).toEqual([body.bannerPath.split("/")[1]])
    })

    it("rejects a missing file, or another type, with 401", async () => {
      const { id } = await world()

      const gif = await upload(gm, id, PNG, "image/gif")
      expect(gif.status).toBe(401)
      expect(gif.body.data.errors).toMatchObject([{ path: ["banner"], code: "wrong_type" }])

      const missing = await upload(gm, id, PNG, "image/png", "picture")
      expect(missing.status).toBe(401)
      expect(missing.body.data.errors).toMatchObject([{ path: ["banner"], code: "missing" }])
      expect(await bannerFiles(id)).toEqual([])
    })

    it("deletes the banner with its world, not when another user tries", async () => {
      const { id } = await world()
      await upload(gm, id, PNG)

      expect((await call(other, "DELETE", `/api/worlds/${id}`)).status).toBe(204)
      expect(await bannerFiles(id)).toHaveLength(1)

      expect((await call(gm, "DELETE", `/api/worlds/${id}`)).status).toBe(204)
      expect(await exists("worlds", id)).toBe(false)
      expect(await bannerFiles(id)).toEqual([])
    })
  })

  describe("main calendar", () => {
    let world: { id: number }
    let elsewhere: { id: number }
    let first: { id: number }
    let second: { id: number }

    beforeAll(async () => {
      world = await createWorld(gm)
      const otherWorld = await createWorld(gm)
      first = await createCalendar(world.id)
      second = await createCalendar(world.id)
      elsewhere = await createCalendar(otherWorld.id)
    })

    afterAll(deleteWorlds)

    const choose = (user: TestUser | null, calendarId: unknown) =>
      call(user, "PATCH", `/api/worlds/${world.id}/main-calendar`, { calendarId })
    const mains = async (user: TestUser | null = gm) => {
      const { status, body } = await call(user, "GET", `/api/calendars/query?worldId=${world.id}`)
      expect(status).toBe(200)
      return body.data
        .filter(({ isMain }: { isMain: boolean }) => isMain)
        .map(({ id }: { id: number }) => id)
    }

    it("is the world's oldest calendar until the GM chooses another", async () => {
      expect(await mains()).toEqual([first.id])

      const chosen = await choose(gm, second.id)
      expect(chosen.status).toBe(200)
      expect(chosen.body).toMatchObject({ id: world.id })
      expect(await mains()).toEqual([second.id])
      expect(await mains(null)).toEqual([second.id])

      expect((await choose(gm, first.id)).status).toBe(200)
      expect(await mains()).toEqual([first.id])
    })

    it("refuses a calendar that is not in the world, and a bad body, with 401", async () => {
      for (const id of [elsewhere.id, 2_000_000_000]) {
        const res = await choose(gm, id)
        expect(res.status).toBe(401)
        expect(res.body.data.errors).toEqual([
          { path: ["calendarId"], code: "not_in_world", message: expect.any(String) }
        ])
      }
      for (const id of [0, "1", null, undefined]) {
        const res = await choose(gm, id)
        expect(res.status).toBe(401)
        expect(res.body.data.errors[0].path).toEqual(["calendarId"])
      }
      expect(await mains()).toEqual([first.id])
    })

    it("does not let another user or a visitor choose", async () => {
      expect((await choose(other, second.id)).status).toBe(500)
      expect((await choose(null, second.id)).status).toBe(403)
      expect(await mains()).toEqual([first.id])
    })

    it("is only told in a world's list", async () => {
      const single = await call(gm, "GET", `/api/calendars/query?id=${first.id}`)
      expect(single.body.data).not.toHaveProperty("isMain")

      const { error } = await admin
        .from("calendars")
        .update({ list_on_explore: true, review_status: "approved" })
        .eq("id", first.id)
      expect(error).toBeNull()
      const listed = await call(null, "GET", "/api/calendars/query?listed=true")
      const calendar = listed.body.data.find(({ id }: { id: number }) => id === first.id)
      expect(calendar).toBeDefined()
      expect(calendar).not.toHaveProperty("isMain")
    })

    it("goes back to the oldest one left when the main calendar is deleted", async () => {
      expect((await choose(gm, second.id)).status).toBe(200)
      expect((await call(gm, "DELETE", `/api/calendars/${second.id}`)).status).toBe(204)
      expect(await mains()).toEqual([first.id])
    })
  })

  describe("calendars", () => {
    afterAll(deleteWorlds)

    const body = (worldId: number) => ({
      name: "Lunar calendar",
      worldId,
      today,
      months: [
        { name: "Primo", days: 30 },
        { name: "Secundo", days: 28 }
      ]
    })

    it("refuses more than 50 months, sent together or added one at a time", async () => {
      const world = await createWorld(gm)
      const months = Array.from({ length: MONTHS_MAX }, () => ({ name: "Month", days: 30 }))
      const month = { name: "One too many", days: 30 }

      const together = await call(gm, "POST", "/api/calendars/create", {
        ...body(world.id),
        months: [...months, month]
      })
      expect(together.status).toBe(401)
      expect(together.body.data.errors).toEqual([
        { path: ["months"], code: "too_big", message: expect.any(String) }
      ])

      const full = await call(gm, "POST", "/api/calendars/create", { ...body(world.id), months })
      expect(full.status).toBe(200)
      const added = await call(gm, "POST", "/api/calendars/months/create", {
        ...month,
        calendar_id: full.body.data.id
      })
      expect(added.status).toBe(401)
      expect(added.body.data.errors).toEqual([
        { path: ["months"], code: "too_many_months", message: expect.any(String) }
      ])
    })

    it("reads calendars in full one at a time, never in a list", async () => {
      const world = await createWorld(gm)
      const calendar = await createCalendar(world.id)
      await createEvent(calendar.id, "Event")
      const find = async (query: string) => {
        const { body } = await call(null, "GET", `/api/calendars/query?full=true${query}`)
        return [body.data].flat().find(({ id }: { id: number }) => id === calendar.id)
      }

      expect((await find(`&id=${calendar.id}`)).events).toHaveLength(1)
      for (const query of [`&worldId=${world.id}`, ""]) {
        const listed = await find(query)
        expect(listed.eventNb).toEqual([{ count: 1 }])
        expect(listed).not.toHaveProperty("events")
      }
    })

    it("lets a GM create a calendar with its months and a short id", async () => {
      const world = await createWorld(gm)

      const res = await call(gm, "POST", "/api/calendars/create", body(world.id))

      expect(res.status).toBe(200)
      expect(res.body.data.short_id).toMatch(/^[\w-]{11}$/)
      const months = await admin
        .from("calendar_months")
        .select("name, position")
        .eq("calendar_id", res.body.data.id)
        .order("position")
      expect(months.data).toEqual([
        { name: "Primo", position: 0 },
        { name: "Secundo", position: 1 }
      ])
    })

    it("needs at least one month, on creation and on an update", async () => {
      const world = await createWorld(gm)
      const calendar = await createCalendar(world.id)
      const noMonths = { ...body(world.id), months: [] }
      const issue = { path: ["months"], code: "too_small", message: expect.any(String) }

      const created = await call(gm, "POST", "/api/calendars/create", noMonths)
      expect(created.status).toBe(401)
      expect(created.body.data.errors).toEqual([issue])

      const updated = await call(gm, "PATCH", `/api/calendars/${calendar.id}`, noMonths)
      expect(updated.status).toBe(401)
      expect(updated.body.data.errors).toEqual([issue])
    })

    it("refuses calendars in someone else's world", async () => {
      const world = await createWorld(gm)

      expect((await call(other, "POST", "/api/calendars/create", body(world.id))).status).toBe(500)
    })

    it("filters calendars by world", async () => {
      const [first, second] = await Promise.all([createWorld(gm), createWorld(gm)])
      const [inFirst] = await Promise.all([createCalendar(first.id), createCalendar(second.id)])

      const res = await call(gm, "GET", `/api/calendars/query?worldId=${first.id}`)

      expect(res.body.data.map((c: { id: number }) => c.id)).toEqual([inFirst.id])
    })

    it("hides draft calendars from visitors, shows them to their GM", async () => {
      const draft = await createCalendar((await createWorld(gm)).id, "draft")
      const path = `/api/calendars/query?shortId=${draft.short_id}&full=true`

      expect(await call(null, "GET", path)).toMatchObject({ status: 200, body: { data: null } })
      expect((await call(gm, "GET", path)).body.data).toMatchObject({
        id: draft.id,
        months: expect.any(Array)
      })
    })

    describe("weeks", () => {
      const weeks = { weekdays: ["Lun", "Mar", "Mer"], weekStart: 2 }
      const storedWeeks = async (id: number) =>
        (await admin.from("calendars").select("weekdays, week_start").eq("id", id).single()).data

      it("saves the weeks on creation and sends them back in queries", async () => {
        const world = await createWorld(gm)

        const res = await call(gm, "POST", "/api/calendars/create", { ...body(world.id), ...weeks })

        expect(res.status).toBe(200)
        expect(await storedWeeks(res.body.data.id)).toEqual({
          weekdays: weeks.weekdays,
          week_start: 2
        })
        // As the calendar page loads it
        const calendar = await call(
          gm,
          "GET",
          `/api/calendars/query?id=${res.body.data.id}&full=true`
        )
        expect(calendar.body.data).toMatchObject(weeks)
        // As the world page lists it
        const listed = await call(gm, "GET", `/api/worlds/query?id=${world.id}&full=true`)
        expect(listed.body.data.calendars[0]).toMatchObject(weeks)
      })

      it("creates a calendar without weeks when none are sent", async () => {
        const world = await createWorld(gm)

        const res = await call(gm, "POST", "/api/calendars/create", body(world.id))

        expect(await storedWeeks(res.body.data.id)).toEqual({ weekdays: [], week_start: 0 })
      })

      it("rejects invalid weeks with 401", async () => {
        const world = await createWorld(gm)
        const create = (extra: object) =>
          call(gm, "POST", "/api/calendars/create", { ...body(world.id), ...extra })

        expect((await create({ weekdays: ["Lun"], weekStart: 0 })).status).toBe(401)
        expect((await create({ weekdays: ["Lun", "Mar"], weekStart: 2 })).status).toBe(401)
        expect((await create({ weekdays: ["Lun", "Mar"] })).status).toBe(401)
      })

      it("keeps the weeks on an update without them, and removes them with an empty list", async () => {
        const world = await createWorld(gm)
        const created = await call(gm, "POST", "/api/calendars/create", {
          ...body(world.id),
          ...weeks
        })
        const id = created.body.data.id

        const renamed = await call(gm, "PATCH", `/api/calendars/${id}`, {
          ...body(world.id),
          name: "Renamed"
        })
        expect(renamed.status).toBe(200)
        expect(renamed.body).toMatchObject({ name: "Renamed", ...weeks })

        const edited = await call(gm, "PATCH", `/api/calendars/${id}`, {
          ...body(world.id),
          weekdays: ["Un", "Deux"],
          weekStart: 1
        })
        expect(edited.body).toMatchObject({ weekdays: ["Un", "Deux"], weekStart: 1 })

        await call(gm, "PATCH", `/api/calendars/${id}`, {
          ...body(world.id),
          weekdays: [],
          weekStart: 0
        })
        expect(await storedWeeks(id)).toEqual({ weekdays: [], week_start: 0 })
      })
    })
  })

  describe("calendar months, extra days and leap rules", () => {
    afterAll(deleteWorlds)

    const leapBody = (worldId: number) => ({
      name: "Leap calendar",
      worldId,
      today: { day: 10, month: 0, year: 5 },
      months: [
        { name: "Primo", days: 30 },
        { name: "Feast", days: 0, kind: "extra", inWeek: false },
        { name: "Secundo", days: 28 }
      ],
      // A festival day every 4 years, and a Gregorian Secundo
      leapRules: [
        { month: 1, days: 1, every: 4, offset: 0 },
        { month: 2, days: 1, every: 4, offset: 0 },
        { month: 2, days: -1, every: 100, offset: 0 }
      ]
    })
    const errors = (res: { body: { data?: { errors?: unknown } } }) => res.body.data?.errors
    const storedMonths = async (calendarId: number) =>
      (
        await admin
          .from("calendar_months")
          .select("id, name, kind, in_week, position")
          .eq("calendar_id", calendarId)
          .order("position")
      ).data!
    const storedRules = async (calendarId: number) =>
      (await admin.from("calendars").select("leap_rules").eq("id", calendarId).single()).data!
        .leap_rules
    const eventMonth = async (id: number) =>
      (await admin.from("calendar_events").select("start_date").eq("id", id).single()).data!
        .start_date.month
    const create = async () => {
      const world = await createWorld(gm)
      const res = await call(gm, "POST", "/api/calendars/create", leapBody(world.id))
      expect(res.status).toBe(200)
      return { world, id: res.body.data.id as number }
    }

    it("saves extra days and leap rules on creation, and sends them back in queries", async () => {
      const { world, id } = await create()

      expect(await storedMonths(id)).toMatchObject([
        { name: "Primo", kind: "month", in_week: true, position: 0 },
        { name: "Feast", kind: "extra", in_week: false, position: 1 },
        { name: "Secundo", kind: "month", in_week: true, position: 2 }
      ])
      expect(await storedRules(id)).toEqual(leapBody(world.id).leapRules)

      const calendar = await call(gm, "GET", `/api/calendars/query?id=${id}&full=true`)
      expect(calendar.body.data.leapRules).toEqual(leapBody(world.id).leapRules)
      expect(calendar.body.data.months).toContainEqual(
        expect.objectContaining({ name: "Feast", days: 0, kind: "extra", inWeek: false })
      )
      const listed = await call(gm, "GET", `/api/worlds/query?id=${world.id}&full=true`)
      expect(listed.body.data.calendars[0].leapRules).toEqual(leapBody(world.id).leapRules)
      expect(listed.body.data.calendars[0].months[1]).toMatchObject({ kind: "extra" })
    })

    it("rejects rules on missing months or leaving a month too short, and calendars of extra days only", async () => {
      const world = await createWorld(gm)
      const createWith = (extra: object) =>
        call(gm, "POST", "/api/calendars/create", { ...leapBody(world.id), ...extra })

      expect(
        (await createWith({ leapRules: [{ month: 3, days: 1, every: 4, offset: 0 }] })).status
      ).toBe(401)
      expect(
        (await createWith({ leapRules: [{ month: 1, days: -1, every: 4, offset: 0 }] })).status
      ).toBe(401)
      expect(
        (await createWith({ months: [{ name: "Feast", days: 5, kind: "extra" }], leapRules: [] }))
          .status
      ).toBe(401)
    })

    it("checks event dates against leap years", async () => {
      const { id } = await create()
      const createEventOn = (startDate: object) =>
        call(gm, "POST", "/api/calendars/events/create", {
          event: { title: "Leap", startDate },
          calendarId: id
        })

      expect((await createEventOn({ day: 29, month: 2, year: 4 })).status).toBe(200)
      expect((await createEventOn({ day: 1, month: 1, year: 8 })).status).toBe(200)
      const notLeap = await createEventOn({ day: 29, month: 2, year: 100 })
      expect(notLeap.status).toBe(401)
      expect(errors(notLeap)).toEqual([
        { path: ["event", "startDate"], code: "day_out_of_month", message: expect.any(String) }
      ])
      expect((await createEventOn({ day: 1, month: 1, year: 5 })).status).toBe(401)
    })

    it("moves event dates and leap rules along with months added or reordered on an update", async () => {
      const { world, id } = await create()
      const [primo, feast, secundo] = await storedMonths(id)
      const event = await createEvent(id, "In Secundo", { day: 3, month: 2, year: 5 })

      // Tertio added first, Secundo moved before Primo; no leap rules sent: they follow
      const res = await call(gm, "PATCH", `/api/calendars/${id}`, {
        ...leapBody(world.id),
        leapRules: undefined,
        months: [
          { name: "Tertio", days: 31 },
          { id: secundo!.id, name: "Secundo", days: 28 },
          { id: primo!.id, name: "Primo", days: 30 },
          { id: feast!.id, name: "Feast", days: 0, kind: "extra", inWeek: false }
        ]
      })

      expect(res.status).toBe(200)
      expect((await storedMonths(id)).map((m: { name: string }) => m.name)).toEqual([
        "Tertio",
        "Secundo",
        "Primo",
        "Feast"
      ])
      expect(await eventMonth(event.id)).toBe(1)
      expect(await storedRules(id)).toEqual([
        { month: 3, days: 1, every: 4, offset: 0 },
        { month: 1, days: 1, every: 4, offset: 0 },
        { month: 1, days: -1, every: 100, offset: 0 }
      ])
      expect(res.body.leapRules).toEqual(await storedRules(id))
    })

    it("deletes a month with events, keeping them as orphans that name it", async () => {
      const { world, id } = await create()
      const [primo, feast] = await storedMonths(id)
      const inSecundo = await createEvent(id, "In Secundo", { day: 3, month: 2, year: 5 })
      const spanning = await createEvent(
        id,
        "Spanning",
        { day: 3, month: 0, year: 5 },
        { end_date: { day: 5, month: 2, year: 5 } }
      )
      const stored = async (eventId: number) =>
        (
          await admin
            .from("calendar_events")
            .select("start_date, end_date, orphaned, removed_months")
            .eq("id", eventId)
            .single()
        ).data!

      const res = await call(gm, "PATCH", `/api/calendars/${id}`, {
        ...leapBody(world.id),
        name: "Renamed",
        leapRules: [{ month: 1, days: 1, every: 4, offset: 0 }],
        months: [
          { id: primo!.id, name: "Primo", days: 30 },
          { id: feast!.id, name: "Feast", days: 0, kind: "extra", inWeek: false }
        ]
      })

      expect(res.status).toBe(200)
      expect(res.body.name).toBe("Renamed")
      expect(await storedMonths(id)).toHaveLength(2)
      expect(await stored(inSecundo.id)).toEqual({
        start_date: { day: 3, month: -1, year: 5 },
        end_date: null,
        orphaned: true,
        removed_months: { startDate: "Secundo" }
      })
      expect(await stored(spanning.id)).toEqual({
        start_date: { day: 3, month: 0, year: 5 },
        end_date: { day: 5, month: -1, year: 5 },
        orphaned: true,
        removed_months: { endDate: "Secundo" }
      })

      // The calendar comes with them, deleted months named
      const query = await call(gm, "GET", `/api/calendars/query?id=${id}&full=true`)
      expect(
        query.body.data.events.find((event: { id: number }) => event.id === inSecundo.id)
      ).toMatchObject({ orphaned: true, removedMonths: { startDate: "Secundo" } })

      // Moved to a date that exists: no longer orphaned, nor in a deleted month
      const moved = await call(gm, "PATCH", `/api/calendars/events/${inSecundo.id}`, {
        event: { title: "In Secundo", startDate: { day: 3, month: 0, year: 5 } },
        calendarId: id
      })
      expect(moved.status).toBe(200)
      expect(moved.body).toMatchObject({ orphaned: false, removedMonths: null })
      expect(await stored(inSecundo.id)).toMatchObject({ orphaned: false, removed_months: null })
    })

    it("sends events with a lost date to the GM only, and counts them for the GM only", async () => {
      const world = await createWorld(gm)
      const calendar = await createCalendar(world.id)
      await createEvent(calendar.id, "Dated")
      await createEvent(
        calendar.id,
        "Lost",
        { day: 3, month: -1, year: 5 },
        { orphaned: true, removed_months: { startDate: "Secundo" } }
      )
      const read = async (user: TestUser | null, route: string) => {
        const { status, body } = await call(user, "GET", `/api/${route}`)
        expect(status, route).toBe(200)
        return body.data
      }
      const titles = (events: { title: string }[]) => events.map(({ title }) => title).sort()
      const full = `calendars/query?shortId=${calendar.short_id}&full=true`
      const events = `calendars/events/query?calendarId=${calendar.id}`
      const list = `calendars/query?worldId=${world.id}`

      for (const user of [null, other, gm]) {
        const expected = user === gm ? ["Dated", "Lost"] : ["Dated"]
        const calendarRead = await read(user, full)
        expect(titles(calendarRead.events)).toEqual(expected)
        expect(calendarRead.eventNb).toEqual([{ count: expected.length }])
        expect(titles(await read(user, events))).toEqual(expected)
        expect((await read(user, list))[0].eventNb).toEqual([{ count: expected.length }])
      }
    })

    it("rejects a single month sent without its calendar", async () => {
      const res = await call(gm, "POST", "/api/calendars/months/create", { name: "Lost", days: 30 })

      expect(res.status).toBe(401)
      expect(res.body.data.errors).toEqual([
        { path: ["calendar_id"], code: "invalid_type", message: expect.any(String) }
      ])
    })

    it("adds, moves and deletes single months, moving events and leap rules along", async () => {
      const { id } = await create()
      const event = await createEvent(id, "In Secundo", { day: 3, month: 2, year: 5 })

      // Added first: every month moves up one place
      const added = await call(gm, "POST", "/api/calendars/months/create", {
        name: "Tertio",
        days: 31,
        position: 0,
        calendar_id: id
      })
      expect(added.status).toBe(200)
      expect(added.body).toMatchObject({ name: "Tertio", position: 0, kind: "month", inWeek: true })
      expect(await eventMonth(event.id)).toBe(3)
      expect((await storedRules(id)).map((rule: { month: number }) => rule.month)).toEqual([
        2, 3, 3
      ])

      // Moved last
      const moved = await call(gm, "PATCH", `/api/calendars/months/${added.body.id}`, {
        name: "Tertio",
        days: 31,
        position: 3
      })
      expect(moved.status).toBe(200)
      expect(await eventMonth(event.id)).toBe(2)

      // The festival day goes, with its leap rule
      const [, feast, secundo] = await storedMonths(id)
      expect((await call(gm, "DELETE", `/api/calendars/months/${feast!.id}`)).status).toBe(200)
      expect(await eventMonth(event.id)).toBe(1)
      expect(await storedRules(id)).toEqual([
        { month: 1, days: 1, every: 4, offset: 0 },
        { month: 1, days: -1, every: 100, offset: 0 }
      ])
      // Secundo has an event: it is kept, orphaned
      const deleted = await call(gm, "DELETE", `/api/calendars/months/${secundo!.id}`)
      expect(deleted.status).toBe(200)
      expect(await eventMonth(event.id)).toBe(-1)
      const { data } = await admin
        .from("calendar_events")
        .select("orphaned, removed_months")
        .eq("id", event.id)
        .single()
      expect(data).toEqual({ orphaned: true, removed_months: { startDate: "Secundo" } })
    })

    it("moves today along with its month, and keeps today's month from being deleted", async () => {
      // Today in Secundo
      const { world, id } = await create()
      const [primo, feast, secundo] = await storedMonths(id)
      const storedToday = async () =>
        (await admin.from("calendars").select("today").eq("id", id).single()).data!.today
      await admin
        .from("calendars")
        .update({ today: { day: 10, month: 2, year: 5 } })
        .eq("id", id)

      // Primo deleted on its own: today, in Secundo, moves to month 1
      expect((await call(gm, "DELETE", `/api/calendars/months/${primo!.id}`)).status).toBe(200)
      expect(await storedToday()).toEqual({ day: 10, month: 1, year: 5 })

      // Another regular month, so that Secundo is not the last one
      await call(gm, "POST", "/api/calendars/months/create", {
        name: "Tertio",
        days: 31,
        calendar_id: id
      })
      const refused = await call(gm, "DELETE", `/api/calendars/months/${secundo!.id}`)
      expect(refused.status).toBe(401)
      expect(errors(refused)).toEqual([
        { path: ["months"], code: "month_has_today", message: expect.any(String) }
      ])

      // An update sends today in the new month order: Secundo can go, today moving to the Feast
      const res = await call(gm, "PATCH", `/api/calendars/${id}`, {
        ...leapBody(world.id),
        leapRules: [{ month: 0, days: 1, every: 4, offset: 0 }],
        today: { day: 1, month: 0, year: 4 },
        months: [
          { id: feast!.id, name: "Feast", days: 0, kind: "extra", inWeek: false },
          { name: "Quarto", days: 30 }
        ]
      })
      expect(res.status).toBe(200)
      expect(await storedToday()).toEqual({ day: 1, month: 0, year: 4 })
    })

    describe("seasons", () => {
      const storedSeasons = async (calendarId: number) =>
        (await admin.from("calendars").select("seasons").eq("id", calendarId).single()).data!
          .seasons
      const seasons = [
        { name: "Été", month: 2 },
        { name: "Hiver", month: 0 }
      ]
      const createWithSeasons = async () => {
        const world = await createWorld(gm)
        const res = await call(gm, "POST", "/api/calendars/create", {
          ...leapBody(world.id),
          seasons
        })
        expect(res.status).toBe(200)
        return { world, id: res.body.data.id as number }
      }

      it("saves seasons in start order on creation, and sends them back in queries", async () => {
        const { world, id } = await createWithSeasons()
        const sorted = [
          { name: "Hiver", month: 0 },
          { name: "Été", month: 2 }
        ]

        expect(await storedSeasons(id)).toEqual(sorted)
        const calendar = await call(gm, "GET", `/api/calendars/query?id=${id}&full=true`)
        expect(calendar.body.data.seasons).toEqual(sorted)
        const listed = await call(gm, "GET", `/api/worlds/query?id=${world.id}&full=true`)
        expect(listed.body.data.calendars[0].seasons).toEqual(sorted)
      })

      it("keeps season colours on creation and when months move, and rejects others", async () => {
        const world = await createWorld(gm)
        const created = await call(gm, "POST", "/api/calendars/create", {
          ...leapBody(world.id),
          seasons: [
            { name: "Été", month: 2, color: "amber" },
            { name: "Hiver", month: 0 }
          ]
        })
        expect(created.status).toBe(200)
        const id = created.body.data.id as number
        expect(await storedSeasons(id)).toEqual([
          { name: "Hiver", month: 0 },
          { name: "Été", month: 2, color: "amber" }
        ])

        // A month added first: the seasons move, colours and all
        await call(gm, "POST", "/api/calendars/months/create", {
          name: "Tertio",
          days: 31,
          position: 0,
          calendar_id: id
        })
        expect(await storedSeasons(id)).toEqual([
          { name: "Hiver", month: 1 },
          { name: "Été", month: 3, color: "amber" }
        ])

        const refused = await call(gm, "POST", "/api/calendars/create", {
          ...leapBody(world.id),
          seasons: [{ name: "Été", month: 2, color: "azure" }]
        })
        expect(refused.status).toBe(401)
      })

      it("creates calendars without seasons", async () => {
        const { id } = await create()

        expect(await storedSeasons(id)).toEqual([])
      })

      it("rejects seasons on missing months, or two on the same month", async () => {
        const world = await createWorld(gm)
        const createWith = (body: object) =>
          call(gm, "POST", "/api/calendars/create", { ...leapBody(world.id), ...body })

        const missing = await createWith({ seasons: [{ name: "Été", month: 3 }] })
        expect(missing.status).toBe(401)
        const twice = await createWith({
          seasons: [
            { name: "Été", month: 1 },
            { name: "Hiver", month: 1 }
          ]
        })
        expect(twice.status).toBe(401)
      })

      it("replaces the seasons on an update, and keeps them when they are not sent", async () => {
        const { world, id } = await createWithSeasons()
        const months = (await storedMonths(id)).map(
          (month: { id: number; name: string; kind: string; in_week: boolean }) => ({
            id: month.id,
            name: month.name,
            days: month.name === "Primo" ? 30 : month.name === "Feast" ? 0 : 28,
            kind: month.kind,
            inWeek: month.in_week
          })
        )

        const replaced = await call(gm, "PATCH", `/api/calendars/${id}`, {
          ...leapBody(world.id),
          months,
          seasons: [{ name: "Saison", month: 1 }]
        })
        expect(replaced.status).toBe(200)
        expect(replaced.body.seasons).toEqual([{ name: "Saison", month: 1 }])

        const kept = await call(gm, "PATCH", `/api/calendars/${id}`, {
          ...leapBody(world.id),
          months
        })
        expect(kept.status).toBe(200)
        expect(await storedSeasons(id)).toEqual([{ name: "Saison", month: 1 }])

        const refused = await call(gm, "PATCH", `/api/calendars/${id}`, {
          ...leapBody(world.id),
          months,
          seasons: [{ name: "Saison", month: 3 }]
        })
        expect(refused.status).toBe(401)
        expect(await storedSeasons(id)).toEqual([{ name: "Saison", month: 1 }])
      })

      it("moves seasons with their months, and to the next month when theirs is deleted", async () => {
        // Hiver from Primo (to Feast), Été from Secundo
        const { world, id } = await createWithSeasons()
        const [primo, feast, secundo] = await storedMonths(id)

        // Secundo moved first, Tertio added last; seasons not sent: they follow
        const res = await call(gm, "PATCH", `/api/calendars/${id}`, {
          ...leapBody(world.id),
          leapRules: undefined,
          months: [
            { id: secundo!.id, name: "Secundo", days: 28 },
            { id: primo!.id, name: "Primo", days: 30 },
            { id: feast!.id, name: "Feast", days: 0, kind: "extra", inWeek: false },
            { name: "Tertio", days: 31 }
          ]
        })
        expect(res.status).toBe(200)
        expect(await storedSeasons(id)).toEqual([
          { name: "Été", month: 0 },
          { name: "Hiver", month: 1 }
        ])

        // Primo deleted: Hiver starts with the Feast, its next month, now month 1
        expect((await call(gm, "DELETE", `/api/calendars/months/${primo!.id}`)).status).toBe(200)
        expect(await storedSeasons(id)).toEqual([
          { name: "Été", month: 0 },
          { name: "Hiver", month: 1 }
        ])

        // The Feast deleted too: Hiver starts with Tertio
        expect((await call(gm, "DELETE", `/api/calendars/months/${feast!.id}`)).status).toBe(200)
        expect(await storedSeasons(id)).toEqual([
          { name: "Été", month: 0 },
          { name: "Hiver", month: 1 }
        ])

        // Then Tertio: Hiver has no month left and goes
        const tertio = (await storedMonths(id))[1]!
        expect((await call(gm, "DELETE", `/api/calendars/months/${tertio.id}`)).status).toBe(200)
        expect(await storedSeasons(id)).toEqual([{ name: "Été", month: 0 }])

        // A month added before Secundo: Été moves along
        await call(gm, "POST", "/api/calendars/months/create", {
          name: "Quarto",
          days: 30,
          position: 0,
          calendar_id: id
        })
        expect(await storedSeasons(id)).toEqual([{ name: "Été", month: 1 }])
      })

      describe("start days", () => {
        const issueCodes = (res: { body: { data?: { errors?: unknown } } }) =>
          (errors(res) as { path: unknown[]; code: string }[] | undefined)?.map((issue) => [
            issue.path.join("."),
            issue.code
          ])

        it("saves start days, several seasons in a month ordered by day", async () => {
          const world = await createWorld(gm)
          const created = await call(gm, "POST", "/api/calendars/create", {
            ...leapBody(world.id),
            seasons: [
              { name: "Hiver", month: 2, day: 20 },
              { name: "Automne", month: 2, day: 1 },
              { name: "Été", month: 0, day: 15, color: "amber" },
              { name: "Printemps", month: 0 }
            ]
          })
          expect(created.status).toBe(200)
          const id = created.body.data.id as number
          const sorted = [
            { name: "Printemps", month: 0 },
            { name: "Été", month: 0, day: 15, color: "amber" },
            { name: "Automne", month: 2, day: 1 },
            { name: "Hiver", month: 2, day: 20 }
          ]

          expect(await storedSeasons(id)).toEqual(sorted)
          const calendar = await call(gm, "GET", `/api/calendars/query?id=${id}&full=true`)
          expect(calendar.body.data.seasons).toEqual(sorted)
        })

        it("accepts a day only leap years have, and refuses days the month never has", async () => {
          const world = await createWorld(gm)
          const createWith = (body: object) =>
            call(gm, "POST", "/api/calendars/create", { ...leapBody(world.id), ...body })

          // Secundo has 28 days, 29 in leap years; the Feast none, 1 in leap years
          const leap = await createWith({
            seasons: [
              { name: "Été", month: 2, day: 29 },
              { name: "Fêtes", month: 1 }
            ]
          })
          expect(leap.status).toBe(200)

          const past = await createWith({
            seasons: [
              { name: "Été", month: 2, day: 30 },
              { name: "Fêtes", month: 1, day: 2 }
            ]
          })
          // Refused by the request schema, which lists no issues on creation
          expect(past.status).toBe(401)

          // Without leap rules, Secundo never has a 29th: only the API can tell
          const noLeaps = await createWith({
            leapRules: undefined,
            seasons: [{ name: "Été", month: 2, day: 29 }]
          })
          expect(noLeaps.status).toBe(401)
          expect(issueCodes(noLeaps)).toEqual([["seasons.0.day", "day_out_of_month"]])
        })

        it("refuses two seasons on the same day, day 1 included", async () => {
          const world = await createWorld(gm)
          const res = await call(gm, "POST", "/api/calendars/create", {
            ...leapBody(world.id),
            leapRules: undefined,
            seasons: [
              { name: "Été", month: 0 },
              { name: "Hiver", month: 0, day: 1 }
            ]
          })

          expect(res.status).toBe(401)
        })

        it("checks start days against the stored leap rules on an update without them", async () => {
          const { world, id } = await createWithSeasons()
          const months = (await storedMonths(id)).map(
            (month: { id: number; name: string; kind: string; in_week: boolean }) => ({
              id: month.id,
              name: month.name,
              days: month.name === "Primo" ? 30 : month.name === "Feast" ? 0 : 28,
              kind: month.kind,
              inWeek: month.in_week
            })
          )
          const update = (seasons: object[]) =>
            call(gm, "PATCH", `/api/calendars/${id}`, {
              ...leapBody(world.id),
              leapRules: undefined,
              months,
              seasons
            })

          const leap = await update([{ name: "Été", month: 2, day: 29 }])
          expect(leap.status).toBe(200)
          expect(await storedSeasons(id)).toEqual([{ name: "Été", month: 2, day: 29 }])

          const past = await update([{ name: "Été", month: 2, day: 30 }])
          expect(past.status).toBe(401)
          expect(issueCodes(past)).toEqual([["seasons.0.day", "day_out_of_month"]])
          expect(await storedSeasons(id)).toEqual([{ name: "Été", month: 2, day: 29 }])
        })

        it("refuses to shorten a month under a season's start day", async () => {
          const world = await createWorld(gm)
          const created = await call(gm, "POST", "/api/calendars/create", {
            ...leapBody(world.id),
            seasons: [
              { name: "Hiver", month: 0 },
              { name: "Été", month: 0, day: 25 }
            ]
          })
          const id = created.body.data.id as number
          const [primo] = await storedMonths(id)

          const res = await call(gm, "PATCH", `/api/calendars/months/${primo!.id}`, {
            name: "Primo",
            days: 24
          })
          expect(res.status).toBe(401)
          expect(issueCodes(res)).toEqual([["seasons.1.day", "day_out_of_month"]])

          const longer = await call(gm, "PATCH", `/api/calendars/months/${primo!.id}`, {
            name: "Primo",
            days: 25
          })
          expect(longer.status).toBe(200)
        })

        it("keeps start days when months move, and starts on day 1 of the next month when theirs is deleted", async () => {
          const world = await createWorld(gm)
          const created = await call(gm, "POST", "/api/calendars/create", {
            ...leapBody(world.id),
            // Today out of Primo, so that it can be deleted
            today: { day: 10, month: 2, year: 5 },
            seasons: [
              { name: "Hiver", month: 0, day: 10, color: "sky" },
              { name: "Été", month: 2, day: 5 }
            ]
          })
          const id = created.body.data.id as number
          const [primo] = await storedMonths(id)

          // A month added first: both seasons move, on the same days
          await call(gm, "POST", "/api/calendars/months/create", {
            name: "Tertio",
            days: 31,
            position: 0,
            calendar_id: id
          })
          expect(await storedSeasons(id)).toEqual([
            { name: "Hiver", month: 1, day: 10, color: "sky" },
            { name: "Été", month: 3, day: 5 }
          ])

          // Primo deleted: Hiver starts on day 1 of the Feast, now month 1
          expect((await call(gm, "DELETE", `/api/calendars/months/${primo!.id}`)).status).toBe(200)
          expect(await storedSeasons(id)).toEqual([
            { name: "Hiver", month: 1, color: "sky" },
            { name: "Été", month: 2, day: 5 }
          ])
        })
      })
    })

    describe("eras", () => {
      const issueCodes = (res: { body: { data?: { errors?: unknown } } }) =>
        (errors(res) as { path: unknown[]; code: string }[] | undefined)?.map((issue) => [
          issue.path.join("."),
          issue.code
        ])
      const storedEras = async (calendarId: number) =>
        (await admin.from("calendars").select("eras").eq("id", calendarId).single()).data!.eras
      // Year 5 ends on 12 Primo: the rest of Primo, the Feast and Secundo never happen that year
      const moons = {
        name: "Âge des Lunes",
        acronym: "AL",
        start: { day: 1, month: 0, year: 0 },
        end: { day: 12, month: 0, year: 5 },
        resetYears: true,
        endsYear: true
      }
      const ashes = {
        name: "Âge des Cendres",
        acronym: "AC",
        start: { day: 1, month: 0, year: 6 },
        resetYears: false,
        endsYear: false
      }
      const createWith = async (body: object = {}) => {
        const world = await createWorld(gm)
        const res = await call(gm, "POST", "/api/calendars/create", {
          ...leapBody(world.id),
          ...body
        })
        return { world, res, id: res.body?.data?.id as number }
      }
      const monthsOf = async (id: number) =>
        (await storedMonths(id)).map(
          (month: { id: number; name: string; kind: string; in_week: boolean }) => ({
            id: month.id,
            name: month.name,
            days: month.name === "Primo" ? 30 : month.name === "Feast" ? 0 : 28,
            kind: month.kind,
            inWeek: month.in_week
          })
        )
      const orphaned = async (ids: number[]) =>
        Object.fromEntries(
          (
            (await admin.from("calendar_events").select("id, orphaned").in("id", ids)).data ?? []
          ).map((event: { id: number; orphaned: boolean }) => [event.id, event.orphaned])
        )

      it("saves eras in start order on creation, and sends them back in queries", async () => {
        const { world, res, id } = await createWith({ eras: [ashes, moons] })
        expect(res.status).toBe(200)

        expect(await storedEras(id)).toEqual([moons, ashes])
        const calendar = await call(gm, "GET", `/api/calendars/query?id=${id}&full=true`)
        expect(calendar.body.data.eras).toEqual([moons, ashes])
        const listed = await call(gm, "GET", `/api/worlds/query?id=${world.id}&full=true`)
        expect(listed.body.data.calendars[0].eras).toEqual([moons, ashes])
      })

      it("checks era dates against the months, with the leap rules", async () => {
        // Secundo has 29 days in leap years: year 4 is one, not year 5
        const leap = await createWith({
          eras: [{ ...ashes, start: { day: 29, month: 2, year: 4 } }]
        })
        expect(leap.res.status).toBe(200)

        // Without leap rules, Secundo never has a 29th: only the API can tell
        const noLeaps = await createWith({
          leapRules: undefined,
          eras: [{ ...ashes, start: { day: 29, month: 2, year: 4 } }]
        })
        expect(noLeaps.res.status).toBe(401)
        expect(issueCodes(noLeaps.res)).toEqual([["eras.0.start", "day_out_of_month"]])

        // Overlapping eras are refused by the request schema
        const overlap = await createWith({ eras: [moons, { ...ashes, start: moons.end }] })
        expect(overlap.res.status).toBe(401)
      })

      it("refuses today on a day an era removes, sent or stored", async () => {
        const removedToday = await createWith({
          today: { day: 20, month: 0, year: 5 },
          eras: [moons]
        })
        expect(removedToday.res.status).toBe(401)

        const { world, id } = await createWith()
        const update = await call(gm, "PATCH", `/api/calendars/${id}`, {
          ...leapBody(world.id),
          today: undefined,
          months: await monthsOf(id),
          eras: [{ ...moons, end: { day: 5, month: 0, year: 5 } }]
        })
        expect(update.status).toBe(401)
        expect(issueCodes(update)).toEqual([["today", "today_removed"]])
        expect(await storedEras(id)).toEqual([])
      })

      it("marks events on removed days orphaned, and no longer once the era is gone", async () => {
        const { world, id } = await createWith()
        const kept = await createEvent(id, "Kept", { day: 3, month: 0, year: 5 })
        const removed = await createEvent(id, "Removed", { day: 20, month: 0, year: 5 })
        const endRemoved = await createEvent(
          id,
          "End removed",
          { day: 10, month: 0, year: 5 },
          {
            end_date: { day: 2, month: 2, year: 5 }
          }
        )
        // Its last date is removed, not its occurrences: the series ends there
        const repeated = await createEvent(
          id,
          "Repeated",
          { day: 1, month: 0, year: 0 },
          {
            repeat: { unit: "year", every: 1, until: { day: 20, month: 0, year: 5 } }
          }
        )
        const ids = [kept.id, removed.id, endRemoved.id, repeated.id]
        const update = async (eras: object[]) =>
          call(gm, "PATCH", `/api/calendars/${id}`, {
            ...leapBody(world.id),
            months: await monthsOf(id),
            eras
          })

        expect((await update([moons])).status).toBe(200)
        expect(await orphaned(ids)).toEqual({
          [kept.id]: false,
          [removed.id]: true,
          [endRemoved.id]: true,
          [repeated.id]: false
        })
        const calendar = await call(gm, "GET", `/api/calendars/query?id=${id}&full=true`)
        expect(
          calendar.body.data.events.find((event: { id: number }) => event.id === removed.id)
        ).toMatchObject({ orphaned: true })

        expect((await update([])).status).toBe(200)
        expect(Object.values(await orphaned(ids))).toEqual([false, false, false, false])
      })

      it("marks events on a leap day orphaned when its rule goes", async () => {
        const { world, id } = await createWith()
        const leapDay = await createEvent(id, "Leap day", { day: 29, month: 2, year: 4 })

        const res = await call(gm, "PATCH", `/api/calendars/${id}`, {
          ...leapBody(world.id),
          months: await monthsOf(id),
          leapRules: []
        })
        expect(res.status).toBe(200)
        expect(await orphaned([leapDay.id])).toEqual({ [leapDay.id]: true })
      })

      it("refuses new events on removed days, and saving an orphaned event clears its flag", async () => {
        const { id } = await createWith({ eras: [moons] })
        const createAt = (startDate: object) =>
          call(gm, "POST", "/api/calendars/events/create", {
            event: { title: "Dated", startDate },
            calendarId: id
          })

        const refused = await createAt({ day: 20, month: 0, year: 5 })
        expect(refused.status).toBe(401)
        expect(errors(refused)).toEqual([
          { path: ["event", "startDate"], code: "after_year_end", message: expect.any(String) }
        ])
        expect((await createAt({ day: 12, month: 0, year: 5 })).status).toBe(200)

        const stray = await createEvent(
          id,
          "Stray",
          { day: 20, month: 0, year: 5 },
          { orphaned: true }
        )
        const moved = await call(gm, "PATCH", `/api/calendars/events/${stray.id}`, {
          event: { title: "Stray", startDate: { day: 1, month: 0, year: 6 } },
          calendarId: id
        })
        expect(moved.status).toBe(200)
        expect(moved.body).toMatchObject({ orphaned: false })
        expect(await orphaned([stray.id])).toEqual({ [stray.id]: false })
      })

      it("moves era dates with their months, and refuses deleting a month holding one", async () => {
        const { id } = await createWith({
          eras: [{ ...ashes, start: { day: 3, month: 2, year: 0 } }]
        })
        const months = await storedMonths(id)
        const secundo = months.find((month: { name: string }) => month.name === "Secundo")!

        await call(gm, "POST", "/api/calendars/months/create", {
          name: "Tertio",
          days: 31,
          position: 0,
          calendar_id: id
        })
        expect(await storedEras(id)).toEqual([{ ...ashes, start: { day: 3, month: 3, year: 0 } }])

        const res = await call(gm, "DELETE", `/api/calendars/months/${secundo.id}`)
        expect(res.status).toBe(401)
        expect(issueCodes(res)).toEqual([["months", "month_has_era"]])
        expect(await storedMonths(id)).toHaveLength(4)
      })
    })

    it("saves nothing when one part of an update is refused", async () => {
      const { world, id } = await create()
      const foreign = await createWorld(other)
      const read = async () =>
        (
          await admin
            .from("calendars")
            .select(
              "name, today, world_id, months:calendar_months (id, name), categories:calendar_event_categories (name)"
            )
            .eq("id", id)
            .single()
        ).data!
      const before = await read()
      const months = (await storedMonths(id)).map(({ id, kind, name, position }) => ({
        id,
        name: `${name} renamed`,
        days: kind === "extra" ? 0 : 28,
        kind,
        position
      }))
      const body = { name: "Renamed", worldId: world.id, today, months, categories: [] }

      for (const [refused, status] of [
        [{ categories: [{ id: 1, name: "Deleted in another tab" }] }, 401],
        [{ categories: [{ name: "New" }], color: "unknown" }, 500],
        [{ categories: [{ name: "New" }], worldId: foreign.id }, 500]
      ] as const) {
        const res = await call(gm, "PATCH", `/api/calendars/${id}`, { ...body, ...refused })
        expect(res.status).toBe(status)
        expect(await read()).toEqual(before)
      }
    })

    it("says so when the calendar's new world is full, and saves nothing", async () => {
      const { id } = await create()
      const full = await createWorld(gm)
      await admin
        .from("calendars")
        .insert(Array.from({ length: 50 }, (_, n) => ({ name: `C${n}`, world_id: full.id, today })))
      const months = (await storedMonths(id)).map(({ id, name }) => ({ id, name, days: 28 }))

      const res = await call(gm, "PATCH", `/api/calendars/${id}`, {
        name: "Moved",
        worldId: full.id,
        today,
        months
      })

      expect(res.status).toBe(401)
      expect(errors(res)).toMatchObject([{ code: "too_many_rows" }])
      expect((await storedMonths(id))[0]).toMatchObject({ name: "Primo" })
    })

    it("marks every event of a very full calendar, and each back once its date exists again", async () => {
      const count = 2500
      const { id: worldId } = await createWorld(gm)
      const { id } = await createCalendar(worldId)
      const stored = await storedMonths(id)
      const { error } = await admin.from("calendar_events").insert(
        Array.from({ length: count }, (_, n) => ({
          title: `Event ${n}`,
          start_date: { day: 30, month: 0, year: 1 },
          calendar_id: id
        }))
      )
      expect(error).toBeNull()
      const save = async (days: number) => {
        const months = stored.map(({ id, name }, index) => ({
          id,
          name,
          days: index ? 28 : days
        }))
        const body = { name: "Full", worldId, today, months }
        expect((await call(gm, "PATCH", `/api/calendars/${id}`, body)).status).toBe(200)
        const { count: orphans } = await admin
          .from("calendar_events")
          .select("id", { count: "exact", head: true })
          .eq("calendar_id", id)
          .eq("orphaned", true)
        return orphans
      }

      expect(await save(29)).toBe(count)
      expect(await save(30)).toBe(0)
    })

    it("does not let another user change the months", async () => {
      const { id } = await create()
      const [primo] = await storedMonths(id)

      const res = await call(other, "PATCH", `/api/calendars/months/${primo!.id}`, {
        name: "Hacked",
        days: 30
      })

      expect(res.status).toBe(500)
      expect((await storedMonths(id))[0]).toMatchObject({ name: "Primo" })
    })
  })

  describe("events", () => {
    let calendarId: number

    beforeAll(async () => {
      calendarId = (await createCalendar((await createWorld(gm)).id)).id
    })

    it("lets the GM create, edit and delete an event", async () => {
      const event = { title: "Festival", startDate: { day: 3, month: 0, year: 5 }, hidden: false }

      const created = await call(gm, "POST", "/api/calendars/events/create", { event, calendarId })
      expect(created.status).toBe(200)
      expect(created.body).toMatchObject({ title: "Festival", startDate: event.startDate })

      const edited = await call(gm, "PATCH", `/api/calendars/events/${created.body.id}`, {
        event: { ...event, title: "Grand festival" },
        calendarId
      })
      expect(edited.body.title).toBe("Grand festival")

      expect((await call(gm, "DELETE", `/api/calendars/events/${created.body.id}`)).status).toBe(
        204
      )
      expect(await exists("calendar_events", created.body.id)).toBe(false)
    })

    it("accepts the calendar id as a string", async () => {
      const res = await call(gm, "POST", "/api/calendars/events/create", {
        event: { title: "Numbers", startDate: today },
        calendarId: String(calendarId)
      })

      expect(res.status).toBe(200)
    })

    it("rejects a title over 120 characters with 401, on creation and on an update", async () => {
      const body = { event: { title: "x".repeat(121), startDate: today }, calendarId }
      const issue = { path: ["event", "title"], code: "too_big", message: expect.any(String) }

      const created = await call(gm, "POST", "/api/calendars/events/create", body)
      expect(created.status).toBe(401)
      expect(created.body.data.errors).toEqual([issue])

      const event = await createEvent(calendarId, "Short", today)
      const updated = await call(gm, "PATCH", `/api/calendars/events/${event.id}`, body)
      expect(updated.status).toBe(401)
      expect(updated.body.data.errors).toEqual([issue])
    })

    describe("dates are checked against the calendar's months (30, 28 and 31 days)", () => {
      const create = (startDate: object, endDate?: object) =>
        call(gm, "POST", "/api/calendars/events/create", {
          event: { title: "Dated", startDate, endDate },
          calendarId
        })
      const errors = (res: { body: { data?: { errors?: unknown } } }) => res.body.data?.errors

      it("accepts an event spanning several months", async () => {
        const res = await create({ day: 30, month: 0, year: 5 }, { day: 31, month: 2, year: 5 })

        expect(res.status).toBe(200)
      })

      it("rejects an end before the start", async () => {
        const res = await create({ day: 10, month: 1, year: 5 }, { day: 9, month: 1, year: 5 })

        expect(res.status).toBe(401)
        expect(errors(res)).toEqual([
          { path: ["event", "endDate"], code: "before_start", message: expect.any(String) }
        ])
      })

      it("rejects a day past the end of its month", async () => {
        const res = await create({ day: 29, month: 1, year: 5 })

        expect(res.status).toBe(401)
        expect(errors(res)).toEqual([
          { path: ["event", "startDate"], code: "day_out_of_month", message: expect.any(String) }
        ])
      })

      it("rejects a month the year does not have", async () => {
        const res = await create({ day: 1, month: 3, year: 5 })

        expect(res.status).toBe(401)
        expect(errors(res)).toEqual([
          { path: ["event", "startDate"], code: "month_out_of_year", message: expect.any(String) }
        ])
      })

      it("checks updates too, and leaves the event unchanged", async () => {
        const event = await createEvent(calendarId, "Moved", { day: 10, month: 1, year: 5 })

        const res = await call(gm, "PATCH", `/api/calendars/events/${event.id}`, {
          event: {
            title: "Moved",
            startDate: { day: 10, month: 1, year: 5 },
            endDate: { day: 1, month: 0, year: 5 }
          },
          calendarId
        })

        expect(res.status).toBe(401)
        const { data } = await admin
          .from("calendar_events")
          .select("end_date")
          .eq("id", event.id)
          .single()
        expect(data?.end_date).toBeNull()
      })
    })

    describe("repeated events", () => {
      const monthly = { unit: "month", every: 1 }
      const errors = (res: { body: { data?: { errors?: unknown } } }) => res.body.data?.errors
      const create = (event: object) =>
        call(gm, "POST", "/api/calendars/events/create", {
          event: { title: "Repeated", startDate: { day: 1, month: 0, year: 5 }, ...event },
          calendarId
        })
      const storedRepeat = async (id: number) =>
        (await admin.from("calendar_events").select("repeat").eq("id", id).single()).data?.repeat

      it("saves the rule and sends it back, on creation and in queries", async () => {
        const repeat = { unit: "day", every: 10, until: { day: 1, month: 0, year: 6 } }
        const res = await create({ repeat })

        expect(res.status).toBe(200)
        expect(res.body.repeat).toEqual(repeat)
        // As the calendar page loads it
        const calendar = await call(gm, "GET", `/api/calendars/query?id=${calendarId}&full=true`)
        const listed = calendar.body.data.events.find((e: { id: number }) => e.id === res.body.id)
        expect(listed?.repeat).toEqual(repeat)
      })

      it("saves events without a rule as not repeating", async () => {
        const res = await create({})

        expect(res.body.repeat).toBeNull()
      })

      it("rejects a malformed rule, or one ending both on a date and after a count", async () => {
        const both = await create({
          repeat: { ...monthly, count: 3, until: { day: 1, month: 0, year: 6 } }
        })
        expect(both.status).toBe(401)
        expect(errors(both)).toEqual([
          { path: ["event", "repeat", "count"], code: "custom", message: expect.any(String) }
        ])

        expect((await create({ repeat: { unit: "week", every: 1 } })).status).toBe(401)
      })

      it("rejects an end date before the start, or a day the month does not have", async () => {
        const res = await create({ repeat: { ...monthly, until: { day: 29, month: 1, year: 4 } } })

        expect(res.status).toBe(401)
        expect(errors(res)).toEqual([
          {
            path: ["event", "repeatUntil"],
            code: "day_out_of_month",
            message: expect.any(String)
          }
        ])
      })

      it("rejects occurrences longer than the time between them", async () => {
        // Monthly from the 1st: the shortest month has 28 days
        const res = await create({ endDate: { day: 29, month: 0, year: 5 }, repeat: monthly })

        expect(res.status).toBe(401)
        expect(errors(res)).toEqual([
          { path: ["event", "repeat"], code: "longer_than_interval", message: expect.any(String) }
        ])
      })

      it("keeps the rule on updates without one, and removes it with null", async () => {
        const { body: event } = await create({ repeat: monthly })
        const edit = (changes: object) =>
          call(gm, "PATCH", `/api/calendars/events/${event.id}`, {
            event: { title: "Repeated", startDate: { day: 1, month: 0, year: 5 }, ...changes },
            calendarId
          })

        const kept = await edit({ title: "Renamed" })
        expect(kept.status).toBe(200)
        expect(kept.body.repeat).toEqual(monthly)

        // The kept rule still applies to the new dates
        const tooLong = await edit({ endDate: { day: 29, month: 0, year: 5 } })
        expect(tooLong.status).toBe(401)
        expect(await storedRepeat(event.id)).toEqual(monthly)

        const removed = await edit({ repeat: null })
        expect(removed.body.repeat).toBeNull()
        expect(await storedRepeat(event.id)).toBeNull()
      })
    })

    it("does not let another user add, edit or delete events", async () => {
      const event = await createEvent(calendarId, "Protected")

      expect(
        (
          await call(other, "POST", "/api/calendars/events/create", {
            event: { title: "Spam", startDate: today },
            calendarId
          })
        ).status
      ).toBe(500)
      expect(
        (
          await call(other, "PATCH", `/api/calendars/events/${event.id}`, {
            event: { title: "Hacked", startDate: today },
            calendarId
          })
        ).status
      ).toBe(500)
      expect((await call(other, "DELETE", `/api/calendars/events/${event.id}`)).status).toBe(204)
      expect(await exists("calendar_events", event.id)).toBe(true)
    })

    it("only shows hidden events to the GM", async () => {
      await createEvent(calendarId, "Secret plot", today, { hidden: true })
      const titles = async (user: TestUser | null) =>
        (
          await call(user, "GET", `/api/calendars/query?id=${calendarId}&full=true`)
        ).body.data.events.map((e: { title: string }) => e.title)

      expect(await titles(gm)).toContain("Secret plot")
      expect(await titles(null)).not.toContain("Secret plot")
      expect(await titles(other)).not.toContain("Secret plot")
    })
  })

  describe("several events at once", () => {
    let calendar: { id: number }
    let elsewhere: { id: number }
    let category: { id: number }
    let ids: number[]

    beforeAll(async () => {
      const world = await createWorld(gm)
      calendar = await createCalendar(world.id)
      elsewhere = await createCalendar(world.id)
      category = await createCategory(calendar.id, "Tides")
    })

    beforeEach(async () => {
      ids = [
        (await createEvent(calendar.id, "One", today, { location: "Docks" })).id,
        (await createEvent(calendar.id, "Two", today, { hidden: true })).id,
        (await createEvent(calendar.id, "Three", today, { location: "Keep" })).id
      ]
    })

    afterAll(deleteWorlds)

    const update = (user: TestUser | null, eventIds: unknown, changes: unknown) =>
      call(user, "PATCH", `/api/calendars/${calendar.id}/events`, { ids: eventIds, changes })
    const saved = async () => {
      const { data, error } = await admin
        .from("calendar_events")
        .select("title, category, hidden, location")
        .in("id", ids)
        .order("id")
      expect(error).toBeNull()
      return data!.map((event) => [event.title, event.category, event.hidden, event.location])
    }
    const unchanged = [
      ["One", null, false, "Docks"],
      ["Two", null, true, null],
      ["Three", null, false, "Keep"]
    ]

    it("changes only the fields given, of the events given", async () => {
      const res = await update(gm, ids.slice(0, 2), { category: category.id })
      expect(res.status).toBe(200)
      expect(res.body).toEqual({ updated: 2 })
      expect(await saved()).toEqual([
        ["One", category.id, false, "Docks"],
        ["Two", category.id, true, null],
        ["Three", null, false, "Keep"]
      ])

      expect((await update(gm, ids.slice(1), { hidden: false })).status).toBe(200)
      expect((await update(gm, ids.slice(1), { location: " Ford " })).status).toBe(200)
      expect(await saved()).toEqual([
        ["One", category.id, false, "Docks"],
        ["Two", category.id, false, "Ford"],
        ["Three", null, false, "Ford"]
      ])

      const cleared = await update(gm, [...ids, ids[0]], {
        category: null,
        hidden: true,
        location: null
      })
      expect(cleared.body).toEqual({ updated: 3 })
      expect(await saved()).toEqual([
        ["One", null, true, null],
        ["Two", null, true, null],
        ["Three", null, true, null]
      ])
    })

    it("refuses another calendar's category or event with 401, and saves nothing", async () => {
      const otherCategory = await createCategory(elsewhere.id, "Elsewhere")
      const otherEvent = await createEvent(elsewhere.id, "Elsewhere")

      const badCategory = await update(gm, ids, { category: otherCategory.id, hidden: true })
      expect(badCategory.status).toBe(401)
      expect(badCategory.body.data.errors).toEqual([
        { path: ["changes"], code: "unknown_category", message: expect.any(String) }
      ])

      const badEvent = await update(gm, [...ids, otherEvent.id], { hidden: true })
      expect(badEvent.status).toBe(401)
      expect(badEvent.body.data.errors).toEqual([
        { path: ["ids"], code: "unknown_event", message: expect.any(String) }
      ])
      expect(await saved()).toEqual(unchanged)
    })

    it("refuses a bad body with 401", async () => {
      const paths = async (eventIds: unknown, changes: unknown) => {
        const res = await update(gm, eventIds, changes)
        expect(res.status).toBe(401)
        return res.body.data.errors.map(({ path }: { path: string[] }) => path.join("."))
      }

      expect(await paths([], { hidden: true })).toEqual(["ids"])
      expect(await paths(ids, {})).toEqual(["changes"])
      expect(await paths(ids, { title: "Same" })).toContain("changes")
      expect(await paths(ids, { location: " " })).toEqual(["changes.location"])
      expect(await saved()).toEqual(unchanged)
    })

    it("does not let another user or a visitor change them", async () => {
      const stolen = await update(other, ids, { hidden: true })
      expect(stolen.status).toBe(401)
      expect(stolen.body.data.errors[0].code).toBe("unknown_event")
      expect((await update(null, ids, { hidden: true })).status).toBe(403)
      expect(await saved()).toEqual(unchanged)
    })

    describe("moved together", () => {
      const day = (day: number, month: number, year = today.year) => ({ day, month, year })
      const dates = async (eventIds = ids) => {
        const { data, error } = await admin
          .from("calendar_events")
          .select("start_date, end_date, repeat, orphaned, removed_months")
          .in("id", eventIds)
          .order("id")
        expect(error).toBeNull()
        return data!.map((event) => Object.values(event))
      }
      const refusal = [
        { path: ["changes", "shift"], code: "cannot_move", message: expect.any(String) }
      ]

      it("moves each event by the same amount, with its end and its repeat's", async () => {
        const moving = [
          (await createEvent(calendar.id, "Long", day(30, 0), { end_date: day(2, 1) })).id,
          (
            await createEvent(calendar.id, "Monthly", day(5, 0), {
              repeat: { unit: "month", every: 1, until: day(31, 2) }
            })
          ).id
        ]

        const res = await update(gm, moving, { shift: { amount: 1, unit: "months" } })
        expect(res.status).toBe(200)
        expect(res.body).toEqual({ updated: 2 })
        expect(await dates(moving)).toEqual([
          [day(28, 1), day(2, 2), null, false, null],
          [
            day(5, 1),
            null,
            { unit: "month", every: 1, until: day(30, 0, today.year + 1) },
            false,
            null
          ]
        ])
      })

      it("moves and changes them in one save", async () => {
        const res = await update(gm, ids, { hidden: true, shift: { amount: -1, unit: "years" } })
        expect(res.status).toBe(200)
        const moved = { ...today, year: today.year - 1 }
        expect(await dates()).toEqual(ids.map(() => [moved, null, null, false, null]))
        expect((await saved()).map(([, , hidden]) => hidden)).toEqual([true, true, true])
      })

      it("moves none when one cannot be moved", async () => {
        const broken = await createEvent(calendar.id, "Broken", day(5, 1), { end_date: day(4, 1) })
        const orphan = await createEvent(calendar.id, "Orphan", day(5, -1), { orphaned: true })
        const before = await dates()

        for (const { id } of [broken, orphan]) {
          const res = await update(gm, [...ids, id], {
            hidden: true,
            shift: { amount: 1, unit: "days" }
          })
          expect(res.status).toBe(401)
          expect(res.body.data.errors).toEqual(refusal)
        }
        const far = await update(gm, ids, { shift: { amount: 1_000_000, unit: "years" } })
        expect(far.body.data.errors).toEqual(refusal)
        expect(await dates()).toEqual(before)
        expect(await saved()).toEqual(unchanged)
      })

      it("moves by weeks only in a calendar that has them", async () => {
        const shift = { amount: 2, unit: "weeks" }
        expect((await update(gm, ids, { shift })).body.data.errors).toEqual(refusal)

        const weekly = await createCalendar((await createWorld(gm)).id, "published", {
          weekdays: ["Un", "Deux", "Trois"]
        })
        const event = await createEvent(weekly.id, "Market", day(5, 0))
        const res = await call(gm, "PATCH", `/api/calendars/${weekly.id}/events`, {
          ids: [event.id],
          changes: { shift }
        })
        expect(res.status).toBe(200)
        expect(await dates([event.id])).toEqual([[day(11, 0), null, null, false, null]])
      })

      it("refuses another calendar's event, another user and a visitor", async () => {
        const shift = { amount: 1, unit: "days" }
        const otherEvent = await createEvent(elsewhere.id, "Elsewhere")
        const before = await dates()

        for (const res of [
          await update(gm, [...ids, otherEvent.id], { shift }),
          await update(other, ids, { shift })
        ]) {
          expect(res.status).toBe(401)
          expect(res.body.data.errors).toEqual([
            { path: ["ids"], code: "unknown_event", message: expect.any(String) }
          ])
        }
        expect((await update(null, ids, { shift })).status).toBe(403)
        expect(await dates()).toEqual(before)
      })
    })

    describe("deleted together", () => {
      const remove = (user: TestUser | null, eventIds: unknown) =>
        call(user, "DELETE", `/api/calendars/${calendar.id}/events`, { ids: eventIds })

      it("deletes the events given, and no other", async () => {
        const res = await remove(gm, [ids[0], ids[2], ids[0]])
        expect(res.status).toBe(200)
        expect(res.body).toEqual({ deleted: 2 })
        expect(await saved()).toEqual([unchanged[1]])
      })

      it("deletes none when one is not the calendar's", async () => {
        const otherEvent = await createEvent(elsewhere.id, "Elsewhere")
        const res = await remove(gm, [...ids, otherEvent.id])
        expect(res.status).toBe(401)
        expect(res.body.data.errors).toEqual([
          { path: ["ids"], code: "unknown_event", message: expect.any(String) }
        ])
        expect(await saved()).toEqual(unchanged)
        expect(await exists("calendar_events", otherEvent.id)).toBe(true)
      })

      it("refuses a bad body, another user and a visitor", async () => {
        expect((await remove(gm, [])).body.data.errors[0].path).toEqual(["ids"])
        expect((await remove(gm, undefined)).status).toBe(401)
        expect((await remove(other, ids)).body.data.errors[0].code).toBe("unknown_event")
        expect((await remove(null, ids)).status).toBe(403)
        expect(await saved()).toEqual(unchanged)
      })
    })

    it("takes more events than a query returns", async () => {
      const insert = async () => {
        const { data, error } = await admin
          .from("calendar_events")
          .insert(
            Array.from({ length: 900 }, (_, index) => ({
              title: `Event ${index}`,
              start_date: today,
              calendar_id: calendar.id
            }))
          )
          .select("id")
        expect(error).toBeNull()
        return data!.map(({ id }) => id)
      }
      const all = [...(await insert()), ...(await insert())]

      const res = await update(gm, all, { location: "Everywhere" })
      expect(res.body).toEqual({ updated: 1800 })
      const { count } = await admin
        .from("calendar_events")
        .select("id", { count: "exact", head: true })
        .eq("calendar_id", calendar.id)
        .eq("location", "Everywhere")
      expect(count).toBe(1800)

      const moved = await update(gm, all, { shift: { amount: 1, unit: "years" } })
      expect(moved.body).toEqual({ updated: 1800 })
      const { count: movedCount } = await admin
        .from("calendar_events")
        .select("id", { count: "exact", head: true })
        .eq("calendar_id", calendar.id)
        .eq("start_date->>year", String(today.year + 1))
      expect(movedCount).toBe(1800)

      const removal = await call(gm, "DELETE", `/api/calendars/${calendar.id}/events`, { ids: all })
      expect(removal.body).toEqual({ deleted: 1800 })
    })
  })

  describe("event categories", () => {
    // Regression: the GM used to get no categories at all on a draft calendar
    it("shows the GM the categories of a draft calendar, not visitors", async () => {
      const draft = await createCalendar((await createWorld(gm)).id, "draft")
      await Promise.all([createCategory(draft.id, "Mort"), createCategory(draft.id, "Fête")])
      const path = `/api/calendars/query?id=${draft.id}&full=true`

      const calendar = await call(gm, "GET", path)
      expect(calendar.body.data.categories.map((c: { name: string }) => c.name).sort()).toEqual([
        "Fête",
        "Mort"
      ])
      expect((await call(null, "GET", path)).body.data).toBeNull()
    })

    it("no longer has endpoints of its own: categories are saved with their calendar", async () => {
      const calendar = await createCalendar((await createWorld(gm)).id)

      const res = await call(gm, "POST", "/api/calendars/categories/create", {
        category: { name: "Fête" },
        calendarId: calendar.id
      })

      expect(res.status).toBe(404)
    })
  })

  describe("event categories with their calendar", () => {
    afterAll(deleteWorlds)

    type StoredCategory = { id: number; name: string; color: string; hidden: boolean }
    const errors = (res: { body: { data?: { errors?: unknown } } }) =>
      (res.body.data?.errors as { path: unknown[]; code: string }[] | undefined)?.map((issue) => [
        issue.path.join("."),
        issue.code
      ])
    const storedCategories = async (calendarId: number) =>
      (
        await admin
          .from("calendar_event_categories")
          .select("id, name, color, hidden")
          .eq("calendar_id", calendarId)
          .order("name")
      ).data as StoredCategory[]
    const eventCategory = async (id: number) =>
      (await admin.from("calendar_events").select("category").eq("id", id).single()).data!.category
    /** A PATCH body keeping the calendar's months (created by `createCalendar`) */
    const patchBody = async (calendarId: number, worldId: number, categories?: object[]) => {
      const months = (
        await admin
          .from("calendar_months")
          .select("id, name, days")
          .eq("calendar_id", calendarId)
          .order("position")
      ).data!
      return { name: "Calendar", worldId, today, state: "published", months, categories }
    }
    const setUp = async () => {
      const world = await createWorld(gm)
      const calendar = await createCalendar(world.id)
      const [birth, death] = await Promise.all([
        createCategory(calendar.id, "Naissance", "lime"),
        createCategory(calendar.id, "Décès", "black")
      ])
      return { world, calendar, birth: birth!, death: death! }
    }

    it("saves categories on creation, and sends them back in queries", async () => {
      const world = await createWorld(gm)

      const res = await call(gm, "POST", "/api/calendars/create", {
        name: "Calendar",
        worldId: world.id,
        today: { day: 1, month: 0, year: 1 },
        months: [{ name: "Primo", days: 30 }],
        categories: [
          { name: " Fête ", color: "lime" },
          { name: "Secret", hidden: true }
        ]
      })

      expect(res.status).toBe(200)
      const id = res.body.data.id as number
      expect(await storedCategories(id)).toMatchObject([
        { name: "Fête", color: "lime", hidden: false },
        { name: "Secret", color: "black", hidden: true }
      ])
      const calendar = await call(gm, "GET", `/api/calendars/query?id=${id}&full=true`)
      expect(calendar.body.data.categories).toContainEqual({
        id: expect.any(Number),
        name: "Secret",
        color: "black",
        hidden: true
      })
    })

    it("refuses two categories with the same name on creation, creating nothing", async () => {
      const world = await createWorld(gm)

      const res = await call(gm, "POST", "/api/calendars/create", {
        name: "Duplicates",
        worldId: world.id,
        today: { day: 1, month: 0, year: 1 },
        months: [{ name: "Primo", days: 30 }],
        categories: [{ name: "Fête" }, { name: "fête" }]
      })

      expect(res.status).toBe(401)
      const calendars = await admin.from("calendars").select("id").eq("world_id", world.id)
      expect(calendars.data).toEqual([])
    })

    it("replaces the categories: kept ones updated, new ones added, the others deleted", async () => {
      const { world, calendar, birth, death } = await setUp()
      const [born, died] = await Promise.all([
        createEvent(calendar.id, "Birth", today, { category: birth.id }),
        createEvent(calendar.id, "Death", today, { category: death.id })
      ])

      const res = await call(
        gm,
        "PATCH",
        `/api/calendars/${calendar.id}`,
        await patchBody(calendar.id, world.id, [
          { id: birth.id, name: "Naissances", color: "green", hidden: true },
          { name: "Bataille", color: "red" }
        ])
      )

      expect(res.status).toBe(200)
      expect(await storedCategories(calendar.id)).toEqual([
        { id: expect.any(Number), name: "Bataille", color: "red", hidden: false },
        { id: birth.id, name: "Naissances", color: "green", hidden: true }
      ])
      expect(res.body.categories).toHaveLength(2)
      expect(res.body.categories).toContainEqual({
        id: birth.id,
        name: "Naissances",
        color: "green",
        hidden: true
      })
      expect(await eventCategory(born!.id)).toBe(birth.id)
      expect(await eventCategory(died!.id)).toBeNull()
    })

    it("keeps the categories when none are sent, and deletes them all when [] is", async () => {
      const { world, calendar } = await setUp()

      const kept = await call(
        gm,
        "PATCH",
        `/api/calendars/${calendar.id}`,
        await patchBody(calendar.id, world.id)
      )
      expect(kept.status).toBe(200)
      expect(await storedCategories(calendar.id)).toHaveLength(2)

      const emptied = await call(
        gm,
        "PATCH",
        `/api/calendars/${calendar.id}`,
        await patchBody(calendar.id, world.id, [])
      )
      expect(emptied.status).toBe(200)
      expect(await storedCategories(calendar.id)).toEqual([])
    })

    it("refuses names used twice, and categories of another calendar", async () => {
      const { world, calendar, birth } = await setUp()
      const elsewhere = await setUp()

      const twice = await call(
        gm,
        "PATCH",
        `/api/calendars/${calendar.id}`,
        await patchBody(calendar.id, world.id, [{ name: "Fête" }, { name: " FÊTE" }])
      )
      expect(twice.status).toBe(401)
      expect(errors(twice)).toEqual([["categories.1.name", "custom"]])

      const foreign = await call(
        gm,
        "PATCH",
        `/api/calendars/${calendar.id}`,
        await patchBody(calendar.id, world.id, [
          { id: birth.id, name: "Naissance" },
          { id: elsewhere.birth.id, name: "Ailleurs" }
        ])
      )
      expect(foreign.status).toBe(401)
      expect(errors(foreign)).toEqual([["categories", "unknown_category"]])
      expect(await storedCategories(calendar.id)).toHaveLength(2)
      expect(await storedCategories(elsewhere.calendar.id)).toHaveLength(2)
    })

    it("does not let other users change the categories", async () => {
      const { world, calendar } = await setUp()

      const res = await call(
        other,
        "PATCH",
        `/api/calendars/${calendar.id}`,
        await patchBody(calendar.id, world.id, [])
      )

      expect(res.status).not.toBe(200)
      expect(await storedCategories(calendar.id)).toHaveLength(2)
    })

    it("keeps an event's category on updates without one, and removes it with null", async () => {
      const { calendar, birth } = await setUp()
      const event = await createEvent(calendar.id, "Birth", today, { category: birth.id })
      const update = (category?: object | null) =>
        call(gm, "PATCH", `/api/calendars/events/${event.id}`, {
          event: { title: "Birth", startDate: today, category },
          calendarId: calendar.id
        })

      expect((await update()).body.category).toMatchObject({ id: birth.id })
      expect(await eventCategory(event.id)).toBe(birth.id)

      const removed = await update(null)
      expect(removed.status).toBe(200)
      expect(removed.body.category).toBeNull()
      expect(await eventCategory(event.id)).toBeNull()
    })

    it("saves an event whose category has no colour", async () => {
      const { calendar, birth } = await setUp()
      await admin.from("calendar_event_categories").update({ color: null }).eq("id", birth.id)
      const event = await createEvent(calendar.id, "Birth", today, { category: birth.id })

      const res = await call(gm, "PATCH", `/api/calendars/events/${event.id}`, {
        event: {
          title: "Renamed",
          startDate: today,
          category: { id: birth.id, name: birth.name, color: null }
        },
        calendarId: calendar.id
      })

      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ title: "Renamed", category: { id: birth.id } })
    })

    it("hides hidden categories and their events from visitors, not from the GM", async () => {
      const { calendar, birth, death } = await setUp()
      await admin.from("calendar_event_categories").update({ hidden: true }).eq("id", death.id)
      await Promise.all([
        createEvent(calendar.id, "Birth", today, { category: birth.id }),
        createEvent(calendar.id, "Death", today, { category: death.id }),
        createEvent(calendar.id, "Uncategorised")
      ])
      const path = `/api/calendars/query?id=${calendar.id}&full=true`
      const titles = (data: { events: { title: string }[] }) =>
        data.events.map((event) => event.title).sort()
      const names = (data: { categories: { name: string }[] }) =>
        data.categories.map((category) => category.name).sort()

      const visitor = (await call(null, "GET", path)).body.data
      expect(titles(visitor)).toEqual(["Birth", "Uncategorised"])
      expect(names(visitor)).toEqual(["Naissance"])
      expect(visitor.events.find((e: { title: string }) => e.title === "Birth").category).toEqual({
        id: birth.id,
        name: "Naissance",
        color: "lime",
        hidden: false
      })

      const stranger = (await call(other, "GET", path)).body.data
      expect(titles(stranger)).toEqual(["Birth", "Uncategorised"])

      const gmView = (await call(gm, "GET", path)).body.data
      expect(titles(gmView)).toEqual(["Birth", "Death", "Uncategorised"])
      expect(names(gmView)).toEqual(["Décès", "Naissance"])
      expect(
        gmView.events.find((e: { title: string }) => e.title === "Death").category
      ).toMatchObject({ id: death.id, hidden: true })
    })
  })

  describe("several categories per event", () => {
    afterAll(deleteWorlds)

    interface SentCategory {
      id: number
      name: string
      hidden: boolean
      secret?: boolean
    }
    interface SentEvent {
      id: number
      title: string
      category: SentCategory | null
      secondaryCategories: SentCategory[]
    }
    const named = ({ category, secondaryCategories }: SentEvent) => [
      category?.name ?? null,
      ...secondaryCategories.map(({ name, secret }) => (secret ? `${name} (eye closed)` : name))
    ]
    const errors = (res: { body: { data?: { errors?: { path: string[]; code: string }[] } } }) =>
      res.body.data?.errors?.map(({ path, code }) => [path.join("."), code])
    const setUp = async () => {
      const world = await createWorld(gm)
      const calendar = await createCalendar(world.id)
      const [feast, war, plot, notes] = await Promise.all([
        createCategory(calendar.id, "Feast"),
        createCategory(calendar.id, "War"),
        createCategory(calendar.id, "Plot"),
        createCategory(calendar.id, "Notes", "black", true)
      ])
      const save = (event: object, id?: number, user: TestUser | null = gm) =>
        call(
          user,
          id ? "PATCH" : "POST",
          id ? `/api/calendars/events/${id}` : "/api/calendars/events/create",
          { event: { title: "Raid", startDate: today, ...event }, calendarId: calendar.id }
        )
      const change = (ids: number[], changes: object) =>
        call(gm, "PATCH", `/api/calendars/${calendar.id}/events`, { ids, changes })
      const stored = async (id: number) => {
        const { body } = await call(gm, "GET", `/api/calendars/query?id=${calendar.id}&full=true`)
        return named(body.data.events.find((event: SentEvent) => event.id === id))
      }
      return { world, calendar, feast, war, plot, notes, save, change, stored }
    }

    it("saves them on creation: the first one shown first, then the others by name", async () => {
      const { feast, war, plot, save, stored } = await setUp()
      const res = await save({
        categoryIds: [plot.id, war.id, feast.id],
        secretCategoryIds: [plot.id]
      })

      expect(res.status).toBe(200)
      expect(res.body).not.toHaveProperty("categoryLinks")
      expect(res.body.category).toEqual({ id: war.id, name: "War", color: "red", hidden: false })
      expect(res.body.secondaryCategories).toEqual([
        { id: feast.id, name: "Feast", color: "red", hidden: false },
        { id: plot.id, name: "Plot", color: "red", hidden: false, secret: true }
      ])
      expect(await stored(res.body.id)).toEqual(["War", "Feast", "Plot (eye closed)"])
    })

    it("replaces them on an update, keeps them when none are sent, and removes them with []", async () => {
      const { calendar, feast, war, plot, save } = await setUp()
      const { id } = await createEvent(calendar.id, "Raid", today, {
        categoryIds: [war.id, plot.id],
        secretCategoryIds: [plot.id]
      })
      const saved = async (event: object) => named((await save(event, id)).body)

      expect(await saved({ title: "Renamed" })).toEqual(["War", "Plot (eye closed)"])
      expect(await saved({ categoryIds: [plot.id, feast.id] })).toEqual(["Plot", "Feast"])
      expect(await saved({ categoryIds: [plot.id], secretCategoryIds: [plot.id] })).toEqual([
        null,
        "Plot (eye closed)"
      ])
      expect(await saved({ categoryIds: [] })).toEqual([null])
    })

    it("still takes one category from the version already online, and keeps the others", async () => {
      const { calendar, feast, war, plot, save } = await setUp()
      const { id } = await createEvent(calendar.id, "Raid", today, {
        categoryIds: [war.id, feast.id, plot.id],
        secretCategoryIds: [plot.id]
      })

      const res = await save({ category: { id: feast.id, name: "Feast", color: "red" } }, id)
      expect(named(res.body)).toEqual(["Feast", "Plot (eye closed)"])
    })

    it("refuses another calendar's category, one sent twice and an 11th, saving nothing", async () => {
      const { world, calendar, feast, save, change, stored } = await setUp()
      const elsewhere = await createCategory((await createCalendar(world.id)).id, "Elsewhere")
      const { id } = await createEvent(calendar.id, "Raid", today, { categoryIds: [feast.id] })
      const more = await Promise.all(
        Array.from({ length: 10 }, (_, index) => createCategory(calendar.id, `C${index}`))
      )
      const moreIds = more.map((category) => category.id)

      for (const [res, issue] of [
        [
          await save({ title: "New", categoryIds: [feast.id, elsewhere.id] }),
          ["event.categoryIds", "unknown_category"]
        ],
        [
          await save({ title: "New", category: { id: elsewhere.id, name: "Elsewhere" } }, id),
          ["event.categoryIds", "unknown_category"]
        ],
        [await save({ categoryIds: [feast.id, feast.id] }, id), ["event.categoryIds", "custom"]],
        [await save({ categoryIds: [feast.id, ...moreIds] }, id), ["event.categoryIds", "too_big"]],
        [await change([id], { addCategoryIds: [elsewhere.id] }), ["changes", "unknown_category"]],
        [
          await change([id], { addCategoryIds: moreIds }),
          ["changes.addCategoryIds", "too_many_event_categories"]
        ]
      ] as const) {
        expect(res.status).toBe(401)
        expect(errors(res)).toEqual([issue])
      }
      expect(await stored(id)).toEqual(["Feast"])
      expect(await exists("calendar_events", id)).toBe(true)
      const { count } = await admin
        .from("calendar_events")
        .select("id", { count: "exact", head: true })
        .eq("calendar_id", calendar.id)
      expect(count).toBe(1)
    })

    it("refuses more than 10 for an event that already has several", async () => {
      const { calendar, feast, war, change } = await setUp()
      const more = await Promise.all(
        Array.from({ length: 10 }, (_, index) => createCategory(calendar.id, `C${index}`))
      )
      const { id } = await createEvent(calendar.id, "Raid", today, {
        categoryIds: [feast.id, war.id]
      })
      const res = await change([id], { addCategoryIds: more.map((category) => category.id) })
      expect(res.status).toBe(401)
      expect(errors(res)).toEqual([["changes.addCategoryIds", "too_many_event_categories"]])
    })

    it("adds and removes them for several events, a secret one staying secret", async () => {
      const { calendar, feast, war, plot, change, stored } = await setUp()
      const [raid, secretive, plain] = await Promise.all([
        createEvent(calendar.id, "Raid", today, { categoryIds: [war.id, feast.id] }),
        createEvent(calendar.id, "Fire", today, {
          categoryIds: [plot.id],
          secretCategoryIds: [plot.id]
        }),
        createEvent(calendar.id, "Plain")
      ])
      const res = await change([raid.id, secretive.id, plain.id], {
        addCategoryIds: [plot.id],
        removeCategoryIds: [war.id]
      })

      expect(res.body).toEqual({ updated: 3 })
      expect(await stored(raid.id)).toEqual(["Feast", "Plot"])
      expect(await stored(secretive.id)).toEqual([null, "Plot (eye closed)"])
      expect(await stored(plain.id)).toEqual(["Plot"])
    })

    it("gives an event the next category shown when its main one is deleted", async () => {
      const { calendar, feast, war, plot, stored } = await setUp()
      const { id } = await createEvent(calendar.id, "Raid", today, {
        categoryIds: [war.id, plot.id, feast.id],
        secretCategoryIds: [feast.id]
      })
      await admin.from("calendar_event_categories").delete().eq("id", war.id)
      expect(await stored(id)).toEqual(["Plot", "Feast (eye closed)"])
    })

    it("shows visitors the events without their secret categories, on every route", async () => {
      const { calendar, feast, war, plot, notes } = await setUp()
      const [raid, , , unseen] = await Promise.all([
        createEvent(calendar.id, "Raid", today, {
          categoryIds: [war.id, feast.id, plot.id, notes.id],
          secretCategoryIds: [plot.id, notes.id]
        }),
        createEvent(calendar.id, "Fire", today, {
          categoryIds: [plot.id],
          secretCategoryIds: [plot.id]
        }),
        createEvent(calendar.id, "Wake", today, {
          categoryIds: [notes.id],
          secretCategoryIds: [notes.id]
        }),
        createEvent(calendar.id, "Unseen", today, { categoryIds: [feast.id, notes.id] })
      ])
      const routes = [
        `/api/calendars/query?id=${calendar.id}&full=true`,
        `/api/calendars/query?shortId=${calendar.short_id}&full=true`,
        `/api/calendars/events/query?calendarId=${calendar.id}`
      ]
      const eventsOf = ({ data }: { data: SentEvent[] | { events: SentEvent[] } }) =>
        Array.isArray(data) ? data : data.events

      for (const user of [null, other]) {
        for (const route of routes) {
          const { status, body } = await call(user, "GET", route)
          expect(status, route).toBe(200)
          expect(
            Object.fromEntries(eventsOf(body).map((event) => [event.title, named(event)])),
            route
          ).toEqual({ Raid: ["War", "Feast"], Fire: [null], Wake: [null] })
          expect(JSON.stringify(body), route).not.toMatch(/secret|Plot|Notes|Unseen/)
        }
      }

      for (const route of routes) {
        const events = eventsOf((await call(gm, "GET", route)).body)
        expect(named(events.find(({ id }) => id === raid.id)!), route).toEqual([
          "War",
          "Feast",
          "Notes (eye closed)",
          "Plot (eye closed)"
        ])
        expect(named(events.find(({ id }) => id === unseen.id)!), route).toEqual(["Feast", "Notes"])
      }
    })

    it("does not let another user or a visitor change them", async () => {
      const { calendar, feast, war, save, stored } = await setUp()
      const { id } = await createEvent(calendar.id, "Raid", today, { categoryIds: [war.id] })

      expect((await save({ categoryIds: [feast.id] }, id, other)).status).toBe(500)
      expect((await save({ categoryIds: [feast.id] }, id, null)).status).toBe(403)
      expect((await save({ categoryIds: [feast.id] }, undefined, other)).status).toBe(500)
      expect(await stored(id)).toEqual(["War"])
    })
  })

  describe("moons with their calendar", () => {
    afterAll(deleteWorlds)

    const errors = (res: { body: { data?: { errors?: unknown } } }) =>
      (res.body.data?.errors as { path: unknown[]; code: string }[] | undefined)?.map((issue) => [
        issue.path.join("."),
        issue.code
      ])
    const storedMoons = async (calendarId: number) =>
      (
        await admin
          .from("calendar_moons")
          .select("name, cycle, shift, rounding, color, shadow_color, hidden")
          .eq("calendar_id", calendarId)
          .order("id")
      ).data!
    const moonNames = async (calendarId: number) =>
      (await storedMoons(calendarId)).map((moon) => moon.name)
    /** A PATCH body keeping the calendar's months (created by `createCalendar`) */
    const patchBody = async (calendarId: number, worldId: number, moons?: object[]) => {
      const months = (
        await admin
          .from("calendar_months")
          .select("id, name, days")
          .eq("calendar_id", calendarId)
          .order("position")
      ).data!
      return { name: "Calendar", worldId, today, state: "published", months, moons }
    }
    /** A published calendar with two moons, Semetos then the hidden Nox */
    const setUp = async () => {
      const world = await createWorld(gm)
      const calendar = await createCalendar(world.id)
      const { error } = await admin.from("calendar_moons").insert([
        { name: "Semetos", cycle: 10, hidden: false, calendar_id: calendar.id },
        { name: "Nox", cycle: 45, hidden: true, calendar_id: calendar.id }
      ])
      if (error) throw error
      return { world, calendar }
    }

    it("saves moons on creation, and sends them back in queries", async () => {
      const world = await createWorld(gm)

      const res = await call(gm, "POST", "/api/calendars/create", {
        name: "Calendar",
        worldId: world.id,
        today: { day: 1, month: 0, year: 1 },
        months: [{ name: "Primo", days: 30 }],
        moons: [
          { name: " Semetos ", cycle: 10, rounding: "floor", color: "#FEFCE8" },
          { name: "Ilia", cycle: 29.53, shift: -7, shadowColor: "#3b2f7a", hidden: true }
        ]
      })

      expect(res.status).toBe(200)
      const id = res.body.data.id as number
      expect(await storedMoons(id)).toEqual([
        {
          name: "Semetos",
          cycle: 10,
          shift: 0,
          rounding: "floor",
          color: "#fefce8",
          shadow_color: "#334155",
          hidden: false
        },
        {
          name: "Ilia",
          cycle: 29.53,
          shift: -7,
          rounding: "round",
          color: "#fefce8",
          shadow_color: "#3b2f7a",
          hidden: true
        }
      ])
      const calendar = await call(gm, "GET", `/api/calendars/query?id=${id}&full=true`)
      expect(calendar.body.data.moons).toEqual([
        expect.objectContaining({ name: "Semetos" }),
        {
          id: expect.any(Number),
          name: "Ilia",
          cycle: 29.53,
          shift: -7,
          rounding: "round",
          color: "#fefce8",
          shadowColor: "#3b2f7a",
          hidden: true
        }
      ])
    })

    it("refuses bad moons on creation, creating nothing", async () => {
      const world = await createWorld(gm)

      const res = await call(gm, "POST", "/api/calendars/create", {
        name: "Duplicates",
        worldId: world.id,
        today: { day: 1, month: 0, year: 1 },
        months: [{ name: "Primo", days: 30 }],
        moons: [
          { name: "Ilia", cycle: 10 },
          { name: "ilia", cycle: 29.531 }
        ]
      })

      expect(res.status).toBe(401)
      expect(errors(res)).toEqual([
        ["moons.1.cycle", "custom"],
        ["moons.1.name", "custom"]
      ])
      const calendars = await admin.from("calendars").select("id").eq("world_id", world.id)
      expect(calendars.data).toEqual([])
    })

    it("replaces the moons, in the order sent", async () => {
      const { world, calendar } = await setUp()

      const res = await call(
        gm,
        "PATCH",
        `/api/calendars/${calendar.id}`,
        await patchBody(calendar.id, world.id, [
          { name: "Nox", cycle: 45, hidden: true },
          { name: "Ilia", cycle: 29.53, rounding: "ceil" },
          { name: "Semetos", cycle: 12 }
        ])
      )

      expect(res.status).toBe(200)
      expect(await moonNames(calendar.id)).toEqual(["Nox", "Ilia", "Semetos"])
      expect(res.body.moons.map((moon: { name: string }) => moon.name)).toEqual([
        "Nox",
        "Ilia",
        "Semetos"
      ])
      expect(res.body.moons[1]).toMatchObject({ cycle: 29.53, rounding: "ceil", hidden: false })
    })

    it("keeps the moons when none are sent, and deletes them all when [] is", async () => {
      const { world, calendar } = await setUp()

      const kept = await call(
        gm,
        "PATCH",
        `/api/calendars/${calendar.id}`,
        await patchBody(calendar.id, world.id)
      )
      expect(kept.status).toBe(200)
      expect(await moonNames(calendar.id)).toEqual(["Semetos", "Nox"])

      const emptied = await call(
        gm,
        "PATCH",
        `/api/calendars/${calendar.id}`,
        await patchBody(calendar.id, world.id, [])
      )
      expect(emptied.status).toBe(200)
      expect(await moonNames(calendar.id)).toEqual([])
    })

    it("refuses names used twice, cycles in thousandths and more than 12 moons", async () => {
      const { world, calendar } = await setUp()

      const twice = await call(
        gm,
        "PATCH",
        `/api/calendars/${calendar.id}`,
        await patchBody(calendar.id, world.id, [
          { name: "Ilia", cycle: 10 },
          { name: " ILIA", cycle: 12 }
        ])
      )
      expect(twice.status).toBe(401)
      expect(errors(twice)).toEqual([["moons.1.name", "custom"]])

      const thousandths = await call(
        gm,
        "PATCH",
        `/api/calendars/${calendar.id}`,
        await patchBody(calendar.id, world.id, [{ name: "Ilia", cycle: 29.531 }])
      )
      expect(thousandths.status).toBe(401)
      expect(errors(thousandths)).toEqual([["moons.0.cycle", "custom"]])

      const moons = Array.from({ length: 13 }, (_, i) => ({ name: `Lune ${i}`, cycle: 10 }))
      const tooMany = await call(
        gm,
        "PATCH",
        `/api/calendars/${calendar.id}`,
        await patchBody(calendar.id, world.id, moons)
      )
      expect(tooMany.status).toBe(401)
      expect(errors(tooMany)).toEqual([["moons", "too_big"]])
      expect(await moonNames(calendar.id)).toEqual(["Semetos", "Nox"])
    })

    it("does not let other users change the moons", async () => {
      const { world, calendar } = await setUp()

      const res = await call(
        other,
        "PATCH",
        `/api/calendars/${calendar.id}`,
        await patchBody(calendar.id, world.id, [])
      )

      expect(res.status).not.toBe(200)
      expect(await moonNames(calendar.id)).toEqual(["Semetos", "Nox"])
    })

    it("hides hidden moons from visitors, not from the GM, in a steady order", async () => {
      const { calendar } = await setUp()
      // An updated row moves to the end of the table: the query still orders by id
      await admin.from("calendar_moons").update({ cycle: 11 }).eq("name", "Semetos")
      const path = `/api/calendars/query?id=${calendar.id}&full=true`
      const names = (data: { moons: { name: string }[] }) => data.moons.map((moon) => moon.name)

      expect(names((await call(null, "GET", path)).body.data)).toEqual(["Semetos"])
      expect(names((await call(other, "GET", path)).body.data)).toEqual(["Semetos"])
      expect(names((await call(gm, "GET", path)).body.data)).toEqual(["Semetos", "Nox"])
    })
  })

  describe("calendar templates", () => {
    it.each(calendarTemplates.map((template) => ({ id: template.id, template })))(
      "creates the $id template as it is",
      async ({ template }) => {
        const world = await createWorld(gm)
        const calendar = template.build({ locale: "fr", now: new Date(), random: Math.random })

        const res = await call(gm, "POST", "/api/calendars/create", {
          ...calendar,
          worldId: world.id
        })
        expect(res.status).toBe(200)

        const stored = await call(
          gm,
          "GET",
          `/api/calendars/query?id=${res.body.data.id}&full=true`
        )
        expect(stored.body.data).toMatchObject({
          name: calendar.name,
          today: calendar.today,
          weekdays: calendar.weekdays,
          leapRules: calendar.leapRules,
          eras: calendar.eras,
          state: "draft"
        })
        expect(stored.body.data.months).toHaveLength(calendar.months.length)
        expect(stored.body.data.seasons).toHaveLength(calendar.seasons.length)
        expect(
          stored.body.data.moons.map((moon: { name: string; cycle: number }) => [
            moon.name,
            moon.cycle
          ])
        ).toEqual(calendar.moons.map((moon) => [moon.name, moon.cycle]))
        expect(stored.body.data.categories).toHaveLength(calendar.categories.length)
        const { count } = await admin
          .from("calendar_events")
          .select("id", { count: "exact", head: true })
          .eq("calendar_id", res.body.data.id)
        expect(count).toBe(calendar.events.length)
      }
    )
  })

  describe("sample events with a new calendar", () => {
    afterAll(deleteWorlds)

    const errors = (res: { body: { data?: { errors?: unknown } } }) =>
      (res.body.data?.errors as { path: unknown[]; code: string }[] | undefined)?.map((issue) => [
        issue.path.join("."),
        issue.code
      ])
    const calendarsOf = async (worldId: number) =>
      (await admin.from("calendars").select("id").eq("world_id", worldId)).data
    /** A new calendar's body: two months, two categories */
    const body = (worldId: number, events: object[]) => ({
      name: "Sampled",
      worldId,
      today: { day: 1, month: 0, year: 10 },
      months: [
        { name: "Primo", days: 30 },
        { name: "Secundo", days: 20 }
      ],
      categories: [
        { name: " Fêtes ", color: "lime" },
        { name: "Notes du MJ", hidden: true }
      ],
      events
    })

    it("stores them, each in the category it points to", async () => {
      const world = await createWorld(gm)

      const res = await call(
        gm,
        "POST",
        "/api/calendars/create",
        body(world.id, [
          {
            title: "Fête du printemps",
            description: "<p>Des fleurs partout.</p>",
            startDate: { day: 3, month: 1, year: 1 },
            repeat: { every: 1, unit: "year" },
            category: 0
          },
          {
            title: "Séance 1",
            startDate: { day: 1, month: 0, year: 10 },
            endDate: { day: 2, month: 0, year: 10 },
            hidden: true,
            category: 1
          },
          { title: "Sans catégorie", location: "Ici", startDate: { day: 30, month: 0, year: 9 } }
        ])
      )

      expect(res.status).toBe(200)
      const id = res.body.data.id as number
      const categories = new Map(
        (
          await admin.from("calendar_event_categories").select("id, name").eq("calendar_id", id)
        ).data!.map((category) => [category.name, category.id])
      )
      const { data: events } = await admin
        .from("calendar_events")
        .select("title, description, location, start_date, end_date, hidden, repeat, category")
        .eq("calendar_id", id)
        .order("title")
      expect(events).toEqual([
        {
          title: "Fête du printemps",
          description: "<p>Des fleurs partout.</p>",
          location: null,
          start_date: { day: 3, month: 1, year: 1 },
          end_date: null,
          hidden: false,
          repeat: { every: 1, unit: "year" },
          category: categories.get("Fêtes")
        },
        {
          title: "Sans catégorie",
          description: null,
          location: "Ici",
          start_date: { day: 30, month: 0, year: 9 },
          end_date: null,
          hidden: false,
          repeat: null,
          category: null
        },
        {
          title: "Séance 1",
          description: null,
          location: null,
          start_date: { day: 1, month: 0, year: 10 },
          end_date: { day: 2, month: 0, year: 10 },
          hidden: true,
          repeat: null,
          category: categories.get("Notes du MJ")
        }
      ])
    })

    it("refuses dates the calendar does not have, creating nothing", async () => {
      const world = await createWorld(gm)

      const res = await call(
        gm,
        "POST",
        "/api/calendars/create",
        body(world.id, [
          { title: "Fine", startDate: { day: 20, month: 1, year: 1 } },
          { title: "Day 25 of a 20-day month", startDate: { day: 25, month: 1, year: 1 } },
          {
            title: "Ends before it starts",
            startDate: { day: 5, month: 0, year: 1 },
            endDate: { day: 4, month: 0, year: 1 }
          }
        ])
      )

      expect(res.status).toBe(401)
      expect(errors(res)).toEqual([
        ["events.1.startDate", "day_out_of_month"],
        ["events.2.endDate", "before_start"]
      ])
      expect(await calendarsOf(world.id)).toEqual([])
    })

    it("stores every category of each event, and which are secret, past one batch", async () => {
      const world = await createWorld(gm)
      const startDate = { day: 1, month: 0, year: 1 }
      const plain = (count: number) =>
        Array.from({ length: count }, (_, index) => ({ title: `Plain ${index}`, startDate }))

      const res = await call(
        gm,
        "POST",
        "/api/calendars/create",
        body(world.id, [
          ...plain(3),
          {
            title: "Both",
            startDate,
            category: 0,
            otherCategories: [{ category: 1, secret: true }]
          },
          ...plain(500),
          { title: "Only secret", startDate, otherCategories: [{ category: 0, secret: true }] },
          { title: "Shown", startDate, category: 1, otherCategories: [{ category: 0 }] }
        ])
      )

      expect(res.status).toBe(200)
      const { data: links } = await admin
        .from("calendar_event_categories_links")
        .select(
          "secret, category:calendar_event_categories!inner (name, calendar_id), event:calendar_events (title, main:calendar_event_categories!calendar_events_category_fkey (name))"
        )
        .eq("category.calendar_id", res.body.data.id)
        .returns<
          {
            secret: boolean
            category: { name: string }
            event: { title: string; main: { name: string } | null }
          }[]
        >()
      expect(
        links!
          .map(({ secret, category, event }) => [
            event.title,
            event.main?.name,
            category.name,
            secret
          ])
          .sort(([a], [b]) => String(a).localeCompare(String(b)))
      ).toEqual([
        ["Both", "Fêtes", "Notes du MJ", true],
        ["Only secret", undefined, "Fêtes", true],
        ["Shown", "Notes du MJ", "Fêtes", false]
      ])
    })

    it("refuses the same category twice on an event, creating nothing", async () => {
      const world = await createWorld(gm)
      const startDate = { day: 1, month: 0, year: 1 }

      const res = await call(
        gm,
        "POST",
        "/api/calendars/create",
        body(world.id, [
          { title: "Twice", startDate, category: 0, otherCategories: [{ category: 0 }] },
          { title: "Unknown", startDate, otherCategories: [{ category: 5 }] }
        ])
      )

      expect(res.status).toBe(401)
      expect(errors(res)).toEqual([
        ["events.0.otherCategories", "custom"],
        ["events.1.otherCategories", "custom"]
      ])
      expect(await calendarsOf(world.id)).toEqual([])
    })

    it("refuses an event in a category the calendar is not sent with", async () => {
      const world = await createWorld(gm)

      const res = await call(
        gm,
        "POST",
        "/api/calendars/create",
        body(world.id, [{ title: "Lost", startDate: { day: 1, month: 0, year: 1 }, category: 2 }])
      )

      expect(res.status).toBe(401)
      expect(errors(res)).toEqual([["events.0.category", "custom"]])
      expect(await calendarsOf(world.id)).toEqual([])
    })

    it("keeps an imported calendar's wiki links and orphaned events", async () => {
      const world = await createWorld(gm)

      const res = await call(
        gm,
        "POST",
        "/api/calendars/create",
        body(world.id, [
          {
            title: "With a wiki",
            startDate: { day: 1, month: 0, year: 1 },
            wiki: "https://leim.example/wiki/page"
          },
          { title: "Still orphaned", startDate: { day: 25, month: 1, year: 1 }, orphaned: true },
          {
            title: "Found again",
            startDate: { day: 2, month: 1, year: 1 },
            endDate: { day: 20, month: 1, year: 1 },
            orphaned: true
          }
        ])
      )

      expect(res.status).toBe(200)
      const { data: events } = await admin
        .from("calendar_events")
        .select("title, wiki, orphaned")
        .eq("calendar_id", res.body.data.id)
        .order("title")
      expect(events).toEqual([
        { title: "Found again", wiki: null, orphaned: false },
        { title: "Still orphaned", wiki: null, orphaned: true },
        { title: "With a wiki", wiki: "https://leim.example/wiki/page", orphaned: false }
      ])
    })

    it("still checks an orphaned event's dates once they exist again", async () => {
      const world = await createWorld(gm)

      const res = await call(
        gm,
        "POST",
        "/api/calendars/create",
        body(world.id, [
          {
            title: "Ends before it starts",
            startDate: { day: 5, month: 0, year: 1 },
            endDate: { day: 4, month: 0, year: 1 },
            orphaned: true
          }
        ])
      )

      expect(res.status).toBe(401)
      expect(errors(res)).toEqual([["events.0.endDate", "before_start"]])
      expect(await calendarsOf(world.id)).toEqual([])
    })

    it("refuses a visitor's calendar, however many events it has", async () => {
      const world = await createWorld(gm)
      const events = Array.from({ length: CALENDAR_EVENTS_MAX }, () => ({
        title: "Event",
        startDate: { day: 1, month: 0, year: 1 }
      }))

      const res = await call(null, "POST", "/api/calendars/create", body(world.id, events))

      expect(res.status).toBe(403)
      expect(await calendarsOf(world.id)).toEqual([])
    })

    it("stores as many events as a calendar may have, and gives them all back", async () => {
      const world = await createWorld(gm)
      const events = Array.from({ length: CALENDAR_EVENTS_MAX }, (_, index) => ({
        title: `Event ${index}`,
        description: `<p>${"x".repeat(EVENT_DESCRIPTION_MAX - 7)}</p>`,
        startDate: { day: (index % 30) + 1, month: 0, year: index },
        category: index % 2
      }))

      const res = await call(gm, "POST", "/api/calendars/create", body(world.id, events))

      expect(res.status).toBe(200)
      const id = res.body.data.id as number
      const { count } = await admin
        .from("calendar_events")
        .select("id", { count: "exact", head: true })
        .eq("calendar_id", id)
      expect(count).toBe(CALENDAR_EVENTS_MAX)

      // The calendar as an export reads it: in full, every event included
      const full = await call(gm, "GET", `/api/calendars/query?id=${id}&full=true`)
      expect(full.status).toBe(200)
      expect(full.body.data.events).toHaveLength(CALENDAR_EVENTS_MAX)
      expect(new Set(full.body.data.events.map(({ id }: { id: number }) => id)).size).toBe(
        CALENDAR_EVENTS_MAX
      )
    })

    it("gives a calendar's events back in the order they were created, even once edited", async () => {
      const world = await createWorld(gm)
      const calendar = await createCalendar(world.id)
      const first = await createEvent(calendar.id, "First")
      await createEvent(calendar.id, "Second")
      await createEvent(calendar.id, "Third")
      // An updated row moves to the end of the table
      await admin.from("calendar_events").update({ location: "Moved" }).eq("id", first.id)

      const titles = (body: { events: { title: string }[] }) =>
        body.events.map(({ title }) => title)
      const full = await call(gm, "GET", `/api/calendars/query?id=${calendar.id}&full=true`)
      expect(titles(full.body.data)).toEqual(["First", "Second", "Third"])
    })
  })

  describe("reports and review requests", () => {
    let reporter: TestUser
    let worldId: number
    let calendarId: number
    let draftCalendarId: number
    let eventId: number

    const report = (user: TestUser | null, body: Record<string, unknown>) =>
      call(user, "POST", "/api/reports/create", body)
    const reported = async (user: TestUser | null, target: string, targetId: number) =>
      (await call(user, "GET", `/api/reports/mine?target=${target}&targetId=${targetId}`)).body
    const requestReview = (user: TestUser | null, target: string, targetId: number) =>
      call(user, "POST", "/api/moderation/request-review", { target, targetId })
    const issue = (code: string, path: unknown[] = ["targetId"]) => [
      { path, code, message: expect.any(String) }
    ]

    beforeAll(async () => {
      reporter = await createUser("Reporter")
      worldId = (await createWorld(gm)).id
      calendarId = (await createCalendar(worldId)).id
      draftCalendarId = (await createCalendar(worldId, "draft")).id
      eventId = (await createEvent(calendarId, "Buy now")).id
    })

    afterAll(async () => {
      await admin.from("content_reports").delete().eq("world_id", worldId)
      await admin.from("moderation_actions").delete().eq("world_id", worldId)
      await deleteUser(reporter)
    })

    it("lets a user report an event, and tells them they did", async () => {
      expect(await reported(other, "event", eventId)).toEqual({ report: null })

      const res = await report(other, {
        target: "event",
        targetId: eventId,
        reason: "spam",
        details: "  Ads  "
      })
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({
        target: "event",
        targetId: eventId,
        reason: "spam",
        details: "Ads",
        status: "open"
      })

      expect(await reported(other, "event", eventId)).toEqual({
        report: { reason: "spam", createdAt: res.body.createdAt }
      })
      expect(await reported(reporter, "event", eventId)).toEqual({ report: null })
      expect(await reported(null, "event", eventId)).toEqual({ report: null })
    })

    it("refuses a second open report on the same item", async () => {
      const body = { target: "calendar", targetId: calendarId, reason: "copyright" }
      expect((await report(reporter, body)).status).toBe(200)

      const res = await report(reporter, { ...body, reason: "spam" })
      expect(res.status).toBe(401)
      expect(res.body.data.errors).toEqual(issue("already_reported"))
    })

    it("refuses visitors with 403", async () => {
      const res = await report(null, { target: "event", targetId: eventId, reason: "spam" })
      expect(res.status).toBe(403)
    })

    it("refuses a bad body, and details missing or too long, with 401", async () => {
      const bad = await report(other, { target: "event", targetId: eventId, reason: "boring" })
      expect(bad.status).toBe(401)
      expect(bad.body.data.errors.map((e: { path: unknown[] }) => e.path)).toEqual([["reason"]])

      const missing = await report(other, { target: "world", targetId: worldId, reason: "other" })
      expect(missing.status).toBe(401)
      expect(missing.body.data.errors).toEqual(issue("details_required", ["details"]))

      const long = await report(other, {
        target: "world",
        targetId: worldId,
        reason: "spam",
        details: "x".repeat(1001)
      })
      expect(long.status).toBe(401)
      expect(long.body.data.errors).toEqual(issue("too_long", ["details"]))
    })

    it("takes a report on a character, then its owner's review request", async () => {
      const [character, secret] = [
        await createCharacter(worldId, "Ilse Varn"),
        await createCharacter(worldId, "Private", { hidden: true })
      ]
      const read = async (user: TestUser | null) =>
        (await call(user, "GET", `/api/characters/query?id=${character.id}`)).body.data

      const res = await report(other, {
        target: "character",
        targetId: character.id,
        reason: "sexual"
      })
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ target: "character", targetId: character.id })
      expect(await reported(other, "character", character.id)).toEqual({
        report: { reason: "sexual", createdAt: res.body.createdAt }
      })

      const own = await report(gm, { target: "character", targetId: character.id, reason: "spam" })
      expect(own.body.data.errors).toEqual(issue("report_own_content"))
      const unseen = await report(other, {
        target: "character",
        targetId: secret.id,
        reason: "spam"
      })
      expect(unseen.body.data.errors).toEqual(issue("report_target_not_found"))

      expect((await requestReview(gm, "character", character.id)).body.data.errors).toEqual(
        issue("review_not_needed")
      )
      expect((await read(gm)).moderation).toBeNull()

      const hidden = await admin
        .from("characters")
        .update({ moderation_hidden_at: new Date().toISOString() })
        .eq("id", character.id)
      expect(hidden.error).toBeNull()
      const note = await admin
        .from("moderation_notes")
        .insert({ character_id: character.id, note: "<p>Too much</p>" })
      expect(note.error).toBeNull()

      expect(await read(null)).toBeNull()
      expect(await read(other)).toBeNull()
      expect((await requestReview(gm, "character", character.id)).status).toBe(200)
      expect((await read(gm)).moderation).toEqual({
        hiddenAt: expect.any(String),
        note: "<p>Too much</p>",
        reviewRequestedAt: expect.any(String)
      })
    })

    it("refuses the reporter's own content and what they cannot see", async () => {
      const own = await report(gm, { target: "event", targetId: eventId, reason: "spam" })
      expect(own.status).toBe(401)
      expect(own.body.data.errors).toEqual(issue("report_own_content"))

      const draft = await report(other, {
        target: "calendar",
        targetId: draftCalendarId,
        reason: "spam"
      })
      expect(draft.status).toBe(401)
      expect(draft.body.data.errors).toEqual(issue("report_target_not_found"))
    })

    it("refuses an 11th report in 24 hours", async () => {
      const limited = await createUser("Busy reporter")
      try {
        const { error } = await admin.from("content_reports").insert(
          Array.from({ length: 10 }, () => ({
            target: "world",
            target_id: worldId,
            reason: "spam",
            status: "resolved",
            reporter_id: limited.id
          }))
        )
        expect(error).toBeNull()

        const res = await report(limited, { target: "world", targetId: worldId, reason: "spam" })
        expect(res.status).toBe(401)
        expect(res.body.data.errors).toEqual(issue("report_limit", []))
      } finally {
        await admin.from("content_reports").delete().eq("reporter_id", limited.id)
        await deleteUser(limited)
      }
    })

    it("lets the owner of hidden content ask for a review, once", async () => {
      const event = await createEvent(calendarId, "Hidden by a moderator")

      const notNeeded = await requestReview(gm, "event", event.id)
      expect(notNeeded.status).toBe(401)
      expect(notNeeded.body.data.errors).toEqual(issue("review_not_needed"))

      for (const { error } of await Promise.all([
        admin
          .from("calendar_events")
          .update({ moderation_hidden_at: new Date().toISOString() })
          .eq("id", event.id),
        admin.from("moderation_notes").insert({ event_id: event.id, note: "<p>Spam</p>" })
      ])) {
        expect(error).toBeNull()
      }

      expect((await requestReview(null, "event", event.id)).status).toBe(403)
      const notOwner = await requestReview(other, "event", event.id)
      expect(notOwner.status).toBe(401)
      expect(notOwner.body.data.errors).toEqual(issue("target_not_found"))

      const requested = await requestReview(gm, "event", event.id)
      expect(requested.status).toBe(200)
      expect(requested.body).toMatchObject({
        action: "request_review",
        target: "event",
        targetId: event.id
      })

      const again = await requestReview(gm, "event", event.id)
      expect(again.status).toBe(401)
      expect(again.body.data.errors).toEqual(issue("review_already_requested"))

      const events = (await call(gm, "GET", `/api/calendars/events/query?calendarId=${calendarId}`))
        .body.data
      expect(events.find((e: { id: number }) => e.id === event.id).moderation).toEqual({
        hiddenAt: expect.any(String),
        note: "<p>Spam</p>",
        reviewRequestedAt: expect.any(String)
      })
    })

    it("keeps a refused calendar's note and reviewer from the public REST API", async () => {
      const refused = await createCalendar(worldId)
      const moderator = await createUser("Moderator", "moderator")
      try {
        const decision = await call(moderator, "POST", "/api/admin/moderate", {
          target: "calendar",
          targetId: refused.id,
          action: "reject",
          note: "<p>Not yet</p>"
        })
        expect(decision.status).toBe(200)

        const visitor = anonClient()
        const row = await visitor
          .from("calendars")
          .select("review_status, moderation_note, reviewed_by")
          .eq("id", refused.id)
          .single()
        expect(row.data).toEqual({
          review_status: "rejected",
          moderation_note: null,
          reviewed_by: null
        })
        const notes = await visitor.from("moderation_notes").select("note")
        expect(notes.error).toBeNull()
        expect(notes.data).toEqual([])

        const read = async (user: TestUser) =>
          (await call(user, "GET", `/api/calendars/query?id=${refused.id}`)).body.data.moderation
        expect(await read(gm)).toMatchObject({ reviewStatus: "rejected", note: "<p>Not yet</p>" })
        expect(await read(other)).toBeNull()
      } finally {
        await admin.from("moderation_actions").delete().eq("calendar_id", refused.id)
        await deleteUser(moderator)
      }
    })

    it("shows the moderation state to the owner only", async () => {
      const calendar = async (user: TestUser | null) =>
        (await call(user, "GET", `/api/calendars/query?id=${calendarId}`)).body.data

      expect((await calendar(gm)).moderation).toMatchObject({
        reviewStatus: "pending",
        hiddenAt: null
      })
      expect((await calendar(other)).moderation).toBeNull()
      expect((await calendar(null)).moderation).toBeNull()
    })
  })

  describe("explore", () => {
    it("lists approved published calendars whose owner wants it only", async () => {
      const world = await createWorld(gm)
      const [approved, pending, unlisted] = await Promise.all([
        createCalendar(world.id, "published", { list_on_explore: true, review_status: "approved" }),
        createCalendar(world.id, "published", { list_on_explore: true }),
        createCalendar(world.id, "published", { review_status: "approved" })
      ])

      const ids = (await call(other, "GET", "/api/calendars/query?listed=true")).body.data.map(
        (c: { id: number }) => c.id
      )
      expect(ids).toContain(approved.id)
      expect(ids).not.toContain(pending.id)
      expect(ids).not.toContain(unlisted.id)

      const all = (await call(other, "GET", `/api/calendars/query?worldId=${world.id}`)).body.data
      expect(all).toHaveLength(3)

      const opened = await call(null, "GET", `/api/calendars/query?shortId=${unlisted.short_id}`)
      expect(opened.body.data).toMatchObject({
        id: unlisted.id,
        listOnExplore: false,
        listed: false
      })
    })

    it("lists a calendar only when its owner asks, and keeps the choice when it is not sent", async () => {
      const world = await createWorld(gm)
      const body = {
        name: "Calendar",
        worldId: world.id,
        today,
        state: "published",
        months: [{ name: "Primo", days: 30, position: 0 }]
      }
      const created = await call(gm, "POST", "/api/calendars/create", body)
      expect(created.status).toBe(200)
      const { id } = created.body.data
      const read = async () =>
        (await call(gm, "GET", `/api/calendars/query?id=${id}&full=true`)).body.data.listOnExplore
      const save = async (changes: object) => {
        const res = await call(gm, "PATCH", `/api/calendars/${id}`, { ...body, ...changes })
        expect(res.status).toBe(200)
        return res.body.listOnExplore
      }

      expect(await read()).toBe(false)
      expect(await save({ listOnExplore: true })).toBe(true)
      expect(await save({ name: "Renamed" })).toBe(true)
      expect(await read()).toBe(true)
      expect(await save({ listOnExplore: false })).toBe(false)

      const listed = await call(gm, "POST", "/api/calendars/create", {
        ...body,
        listOnExplore: true
      })
      expect(listed.body.data.list_on_explore).toBe(true)
    })

    it("gives the world's banner with a calendar read in full only", async () => {
      const world = await createWorld(gm)
      const calendar = await createCalendar(world.id)
      const bannerPath = `${world.id}/banner.webp`
      await admin.from("worlds").update({ banner_path: bannerPath }).eq("id", world.id)
      const path = `/api/calendars/query?shortId=${calendar.short_id}`

      expect((await call(null, "GET", `${path}&full=true`)).body.data.world).toMatchObject({
        bannerPath
      })
      expect((await call(null, "GET", path)).body.data.world).not.toHaveProperty("bannerPath")
    })

    it("tells whether a calendar read by its public id is approved, and nothing more", async () => {
      const world = await createWorld(gm)
      const [approved, pending, rejected] = await Promise.all(
        ["approved", "pending", "rejected"].map((review_status) =>
          createCalendar(world.id, "published", { list_on_explore: true, review_status })
        )
      )
      const read = async (query: string) =>
        (await call(null, "GET", `/api/calendars/query?${query}`)).body.data

      expect(await read(`shortId=${approved!.short_id}`)).toMatchObject({ listed: true })
      expect(await read(`shortId=${approved!.short_id}&full=true`)).toMatchObject({ listed: true })
      expect(await read(`shortId=${pending!.short_id}`)).toMatchObject({ listed: false })

      const refused = await read(`shortId=${rejected!.short_id}`)
      expect(refused).toMatchObject({ id: rejected!.id, listed: false })
      expect(JSON.stringify(refused)).not.toContain("rejected")

      expect(await read(`id=${approved!.id}`)).not.toHaveProperty("listed")
    })
  })

  describe("characters", () => {
    it("are public in published worlds, visible only to the GM in drafts", async () => {
      const [published, draft] = await Promise.all([
        createWorld(gm, "published"),
        createWorld(gm, "draft")
      ])
      await admin.from("characters").insert([
        { name: "Asménys", birth: today, world_id: published.id, hidden: false },
        { name: "Secret NPC", birth: today, world_id: draft.id, hidden: false }
      ])
      const names = async (user: TestUser | null, worldId: number) =>
        (await call(user, "GET", `/api/characters/query?worldId=${worldId}`)).body.data.map(
          (c: { name: string }) => c.name
        )

      expect(await names(null, published.id)).toEqual(["Asménys"])
      expect(await names(other, draft.id)).toEqual([])
      expect(await names(gm, draft.id)).toEqual(["Secret NPC"])
    })

    it("cannot be added to someone else's world through Supabase directly", async () => {
      const world = await createWorld(gm, "published")
      const client = anonClient()
      await client.auth.setSession(other.session)

      const { error } = await client
        .from("characters")
        .insert({ name: "Intruder", birth: today, world_id: world.id })

      expect(error?.code).toBe("42501")
    })
  })
})
