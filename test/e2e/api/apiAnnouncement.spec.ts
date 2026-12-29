import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest"
import { setup } from "@nuxt/test-utils/e2e"
import { ANNOUNCEMENT_TEXT_MAX } from "@@/models/Announcement"
import { call } from "../helpers/api"
import {
  admin as database,
  createUser,
  deleteUser,
  restoreAnnouncement,
  takeAnnouncement,
  type StoredAnnouncement,
  type TestUser
} from "../helpers/supabase"

const ROUTE = "/api/admin/announcement"
const text = {
  textFr: "<p>Nouvelle version <strong>ce soir</strong></p>",
  textEn: '<p>New version <a href="https://example.com">tonight</a></p>'
}

describe("announcement API", async () => {
  await setup({ host: inject("e2eHost") })

  let user: TestUser
  let moderator: TestUser
  let admin: TestUser
  let superAdmin: TestUser
  let kept: StoredAnnouncement | null = null

  const publish = (body: unknown, as: TestUser | null = admin) => call(as, "PUT", ROUTE, body)
  const current = async (as: TestUser | null = null) => {
    const res = await call(as, "GET", "/api/announcement")
    expect(res.status).toBe(200)
    return res.body.announcement
  }

  beforeAll(async () => {
    kept = await takeAnnouncement()
    ;[user, moderator, admin, superAdmin] = await Promise.all([
      createUser("Reader"),
      createUser("Moderator", "moderator"),
      createUser("Admin", "admin"),
      createUser("Super Admin", "sa")
    ])
  })

  beforeEach(async () => {
    await takeAnnouncement()
  })

  afterAll(async () => {
    await restoreAnnouncement(kept)
    await Promise.all([user, moderator, admin, superAdmin].map(deleteUser))
  })

  it("has none at first", async () => {
    expect(await current()).toBeNull()
  })

  it("shows everyone what an admin publishes, until its end", async () => {
    const res = await publish({ ...text, hours: 3 })
    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      id: expect.any(Number),
      ...text,
      publishedAt: expect.any(String),
      endsAt: expect.any(String)
    })
    expect(Date.parse(res.body.endsAt) - Date.parse(res.body.publishedAt)).toBe(3 * 3_600_000)

    for (const reader of [null, user, admin]) expect(await current(reader)).toEqual(res.body)
  })

  it("replaces the one shown, with or without an end", async () => {
    const first = (await publish({ ...text, hours: 1 })).body
    const second = await publish({ ...text, textEn: "<p>Another</p>", hours: null }, superAdmin)

    expect(second.body).toMatchObject({ textEn: "<p>Another</p>", endsAt: null })
    expect(second.body.id).toBeGreaterThan(first.id)
    expect(await current()).toEqual(second.body)
  })

  it("no longer shows one that is over, even to admins", async () => {
    const { error } = await database.from("announcements").insert({
      text_fr: "Passé",
      text_en: "Over",
      published_at: new Date(Date.now() - 7_200_000).toISOString(),
      ends_at: new Date(Date.now() - 3_600_000).toISOString()
    })
    expect(error).toBeNull()

    expect(await current()).toBeNull()
    expect(await current(admin)).toBeNull()
    expect((await publish({ ...text, hours: 1 })).status).toBe(200)
  })

  it("keeps publishing and removing for admins", async () => {
    const { id } = (await publish({ ...text, hours: 1 })).body
    for (const other of [null, user, moderator]) {
      expect((await publish({ ...text, hours: 1 }, other)).status).toBe(403)
      expect((await call(other, "DELETE", `${ROUTE}/${id}`)).status).toBe(403)
    }
    expect((await current()).id).toBe(id)
  })

  it("says which text is missing or too long", async () => {
    const res = await publish({
      textFr: "<p></p>",
      textEn: `<p>${"a".repeat(ANNOUNCEMENT_TEXT_MAX + 1)}</p>`,
      hours: 1
    })
    expect(res.status).toBe(401)
    expect(res.body.data.errors).toEqual([
      { path: ["textFr"], code: "text_required", message: expect.any(String) },
      { path: ["textEn"], code: "too_long", message: expect.any(String) }
    ])
    expect(await current()).toBeNull()
  })

  it("refuses a body or an id that makes no sense", async () => {
    for (const body of [{}, { ...text }, { ...text, hours: 0 }, { ...text, hours: 169 }]) {
      expect((await publish(body)).status, JSON.stringify(body)).toBe(401)
    }
    expect((await call(admin, "DELETE", `${ROUTE}/none`)).status).toBe(401)
  })

  it("refuses to remove an announcement whose id is not a positive number", async () => {
    const res = await call(admin, "DELETE", `${ROUTE}/0`)
    expect(res.status).toBe(401)
    expect(res.body.message).toBe("L'identifiant de l'annonce est manquant ou mal renseigné.")
    expect((await call(moderator, "DELETE", `${ROUTE}/0`)).status).toBe(403)
  })

  it("removes the announcement asked for, not a newer one", async () => {
    const first = (await publish({ ...text, hours: 1 })).body
    const second = (await publish({ ...text, hours: 1 })).body

    expect((await call(admin, "DELETE", `${ROUTE}/${first.id}`)).status).toBe(200)
    expect((await current()).id).toBe(second.id)

    for (let time = 0; time < 2; time++) {
      expect((await call(admin, "DELETE", `${ROUTE}/${second.id}`)).status).toBe(200)
      expect(await current()).toBeNull()
    }
  })
})
