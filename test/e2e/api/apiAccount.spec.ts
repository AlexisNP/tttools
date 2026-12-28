import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { setup } from "@nuxt/test-utils/e2e"
import type { AccountOverview } from "@@/models/Account"
import { call } from "../helpers/api"
import {
  admin,
  bannerFiles,
  createCalendar,
  createCharacter,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  portraitFiles,
  removeBannerFiles,
  removePortraitFiles,
  type TestUser
} from "../helpers/supabase"

const DAY = 24 * 60 * 60 * 1000

describe("account API", async () => {
  await setup({ host: inject("e2eHost") })

  let owner: TestUser
  let other: TestUser
  let leaver: TestUser
  let worldId: number
  let draftWorldId: number
  let otherWorldId: number
  let leaverWorldId: number | undefined
  let leaverCharacterId: number | undefined
  let calendar: Awaited<ReturnType<typeof createCalendar>>
  let otherCalendarId: number

  const visibleTo = async (user: TestUser | null, id: number) =>
    (await call(user, "GET", `/api/calendars/query?id=${id}&full=true`)).body?.data?.id === id

  beforeAll(async () => {
    ;[owner, other, leaver] = await Promise.all([
      createUser("Owner"),
      createUser("Other"),
      createUser("Leaver")
    ])
    worldId = (await createWorld(owner)).id
    draftWorldId = (await createWorld(owner, "draft")).id
    otherWorldId = (await createWorld(other)).id
    calendar = await createCalendar(worldId)
    otherCalendarId = (await createCalendar(otherWorldId)).id
    await createEvent(calendar.id, "Public event")
    await createEvent(calendar.id, "Private event", undefined, { hidden: true })
  })

  afterAll(async () => {
    if (leaverWorldId) await removeBannerFiles(leaverWorldId)
    if (leaverCharacterId) await removePortraitFiles(leaverCharacterId)
    await Promise.all([deleteUser(owner), deleteUser(other), deleteUser(leaver)])
  })

  it("answers 403 to visitors", async () => {
    for (const [method, path] of [
      ["GET", "/api/account"],
      ["GET", "/api/account/deletion"],
      ["POST", "/api/account/deletion"],
      ["DELETE", "/api/account/deletion"],
      ["GET", "/api/account/export"]
    ] as const) {
      expect((await call(null, method, path)).status, `${method} ${path}`).toBe(403)
    }
  })

  it("counts what the account holds", async () => {
    const res = await call(owner, "GET", "/api/account")
    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      worlds: 2,
      calendars: 1,
      events: 2,
      characters: 0,
      banners: 0,
      portraits: 0,
      deletionDays: 14,
      deletion: null,
      ban: null,
      profile: { name: null, nameRemoved: false, isPublic: true }
    } satisfies AccountOverview)
  })

  it("exports the caller's data only, and keeps it out of caches", async () => {
    const res = await call(owner, "GET", "/api/account/export")
    expect(res.status).toBe(200)
    expect(res.headers.get("cache-control")).toBe("no-store")
    expect(res.body.account.email).toBe(owner.email)
    expect(res.body.worlds.map(({ id }: { id: number }) => id)).toEqual([worldId, draftWorldId])
    expect(
      res.body.worlds[0].calendars[0].events.map(({ title }: { title: string }) => title)
    ).toEqual(["Public event", "Private event"])
    expect(JSON.stringify(res.body)).not.toContain(other.email)
  })

  it("closes the account, hides its content, then restores it", async () => {
    expect((await call(owner, "GET", "/api/account/deletion")).body).toEqual({ deletion: null })
    expect(await visibleTo(null, calendar.id)).toBe(true)

    const closed = await call(owner, "POST", "/api/account/deletion")
    expect(closed.status).toBe(200)
    const { requestedAt, dueAt } = closed.body.deletion
    expect(Date.parse(dueAt) - Date.parse(requestedAt)).toBe(14 * DAY)

    const again = await call(owner, "POST", "/api/account/deletion")
    expect(again.status).toBe(200)
    expect(again.body, "asking twice does not move the date").toEqual(closed.body)
    expect((await call(owner, "GET", "/api/account/deletion")).body).toEqual(closed.body)
    expect((await call(owner, "GET", "/api/account")).body.deletion).toEqual(closed.body.deletion)

    expect(await visibleTo(null, calendar.id)).toBe(false)
    expect(await visibleTo(other, calendar.id)).toBe(false)
    expect(await visibleTo(owner, calendar.id)).toBe(true)
    expect(await visibleTo(null, otherCalendarId)).toBe(true)
    expect((await call(owner, "GET", "/api/account/export")).status).toBe(200)

    expect((await call(other, "DELETE", "/api/account/deletion")).status).toBe(200)
    expect(
      (await call(owner, "GET", "/api/account/deletion")).body,
      "nobody restores someone else's account"
    ).toEqual(closed.body)

    const restored = await call(owner, "DELETE", "/api/account/deletion")
    expect(restored.status).toBe(200)
    expect(restored.body).toEqual({ deletion: null })
    expect(await visibleTo(null, calendar.id)).toBe(true)

    expect((await call(owner, "DELETE", "/api/account/deletion")).body).toEqual({ deletion: null })
  })

  it("erases a due account, its content, its banner and portrait files", async () => {
    leaverWorldId = (await createWorld(leaver)).id
    const file = `${randomUUID()}.webp`
    const { error: uploadError } = await admin.storage
      .from("world-banners")
      .upload(`${leaverWorldId}/${file}`, new Blob(["image"], { type: "image/webp" }))
    expect(uploadError).toBeNull()
    expect(await bannerFiles(leaverWorldId)).toEqual([file])

    leaverCharacterId = (await createCharacter(leaverWorldId, "Leaving character")).id
    const { error: portraitUploadError } = await admin.storage
      .from("character-portraits")
      .upload(`${leaverCharacterId}/${file}`, new Blob(["image"], { type: "image/webp" }))
    expect(portraitUploadError).toBeNull()
    expect(await portraitFiles(leaverCharacterId)).toEqual([file])

    expect((await call(leaver, "POST", "/api/account/deletion")).status).toBe(200)
    const { error: dateError } = await admin
      .from("account_deletions")
      .update({ due_at: new Date(Date.now() - 1000).toISOString() })
      .eq("user_id", leaver.id)
    expect(dateError).toBeNull()

    const purge = await admin.rpc("purge_closed_accounts")
    expect(purge.error).toBeNull()
    expect(purge.data).toBeGreaterThanOrEqual(1)
    expect((await admin.auth.admin.getUserById(leaver.id)).data.user).toBeNull()
    expect((await admin.from("worlds").select("id").eq("id", leaverWorldId)).data).toEqual([])
    expect((await admin.from("worlds").select("id").eq("id", worldId)).data).toHaveLength(1)

    expect((await admin.from("characters").select("id").eq("id", leaverCharacterId)).data).toEqual(
      []
    )

    const purges = await Promise.all([
      admin.rpc("purge_orphaned_banners"),
      admin.rpc("purge_orphaned_portraits")
    ])
    expect(
      purges.map(({ error }) => error),
      "the image jobs need the Vault secrets project_url and secret_key: see the README"
    ).toEqual([null, null])
    await expect.poll(() => bannerFiles(leaverWorldId!), { timeout: 10_000 }).toEqual([])
    await expect.poll(() => portraitFiles(leaverCharacterId!), { timeout: 10_000 }).toEqual([])
  })
})
