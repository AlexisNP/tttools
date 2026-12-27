import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { setup } from "@nuxt/test-utils/e2e"
import type { CalendarCharacter } from "@@/models/Characters"
import { call } from "../helpers/api"
import {
  admin,
  clearModeration,
  createCalendar,
  createCharacter,
  createUser,
  createWorld,
  deleteUser,
  reportContent,
  type TestUser
} from "../helpers/supabase"

describe("a calendar's characters in the API", async () => {
  await setup({ host: inject("e2eHost") })

  let gm: TestUser
  let other: TestUser
  let moderator: TestUser
  let world: { id: number }
  let calendar: { id: number; short_id: string }

  const birth = { day: 3, month: 1, year: 1180 }
  const death = { day: 12, month: 2, year: 1241 }

  const read = async (user: TestUser | null, { id, short_id } = calendar) => {
    const [byId, byShortId] = await Promise.all(
      [`id=${id}`, `shortId=${short_id}`].map((query) =>
        call(user, "GET", `/api/calendars/query?full=true&${query}`)
      )
    )
    expect(byShortId!.body.data?.characters).toEqual(byId!.body.data?.characters)
    return byId!.body.data as { characters: CalendarCharacter[] } | null
  }
  const character = (name: string, extra: object = {}, worldId = world.id) =>
    createCharacter(worldId, name, { calendar_id: calendar.id, birth, death, ...extra })
  const hideDates = async (id: number, dates: object) => {
    const { error } = await admin
      .from("character_hidden_dates")
      .insert({ character_id: id, ...dates })
    expect(error).toBeNull()
  }

  beforeAll(async () => {
    ;[gm, other, moderator] = await Promise.all([
      createUser("Alma"),
      createUser("Other"),
      createUser("Moderator", "moderator")
    ])
  })

  beforeAll(async () => {
    world = await createWorld(gm)
    calendar = await createCalendar(world.id)
  })

  afterAll(async () => {
    await clearModeration(world.id)
    await Promise.all([gm, other, moderator].map(deleteUser))
  })

  it("gives those with a date in this calendar, and what their card needs", async () => {
    const elsewhere = await createCalendar(world.id)
    const [shown] = await Promise.all([
      character("Ilse", {
        description: "Harbour master",
        wiki: "https://example.com/ilse"
      }),
      character("Undated", { birth: null, death: null }),
      character("Elsewhere", { calendar_id: elsewhere.id })
    ])

    const portraitPath = `${shown.id}/${randomUUID()}.webp`
    const { error } = await admin
      .from("characters")
      .update({ portrait_path: portraitPath })
      .eq("id", shown.id)
    expect(error).toBeNull()

    const visitor = await read(null)
    expect(visitor?.characters).toEqual([
      {
        id: shown.id,
        shortId: shown.short_id,
        name: "Ilse",
        description: "Harbour master",
        hidden: false,
        birth,
        death,
        portraitPath
      }
    ])
    expect((await read(gm))?.characters.map(({ name }) => name)).toEqual(["Ilse"])

    const partial = await call(gm, "GET", `/api/calendars/query?id=${calendar.id}`)
    expect(partial.body.data).not.toHaveProperty("characters")
  })

  it("tells the GM alone about private characters, hidden dates and moderation", async () => {
    const secret = {
      death: { day: 5, month: 0, year: 7771 },
      birth: { day: 6, month: 0, year: 7772 }
    }
    const secrets = await createCalendar(world.id)
    const add = (name: string, extra: object = {}) =>
      character(name, { calendar_id: secrets.id, ...extra })
    const [hiddenOne, noDeath, noBirth, moderated] = await Promise.all([
      add("Secret-private"),
      add("Hidden death", { death: null }),
      add("Secret-unborn", { birth: null, death: null }),
      add("Secret-moderated", { moderation_hidden_at: new Date().toISOString() })
    ])
    await Promise.all([
      hideDates(noDeath.id, { death: secret.death }),
      hideDates(noBirth.id, { birth: secret.birth })
    ])
    for (const { id } of [hiddenOne, noDeath, noBirth]) await reportContent(other, "character", id)
    const { error } = await admin.from("characters").update({ hidden: true }).eq("id", hiddenOne.id)
    expect(error).toBeNull()
    const direct = await call(moderator, "GET", `/api/characters/query?id=${hiddenOne.id}`)
    expect(direct.body.data?.id).toBe(hiddenOne.id)

    const own = (await read(gm, secrets))!.characters
    const find = (id: number) => own.find((one) => one.id === id)
    expect(find(hiddenOne.id)).toMatchObject({ hidden: true, birth, death })
    expect(find(noDeath.id)).toMatchObject({
      birth,
      death: secret.death,
      hiddenBirth: false,
      hiddenDeath: true
    })
    expect(find(noBirth.id)).toMatchObject({ birth: secret.birth, death: null, hiddenBirth: true })
    expect(find(moderated.id)?.moderation?.hiddenAt).toEqual(expect.any(String))

    for (const user of [null, other, moderator]) {
      const answer = await read(user, secrets)
      expect(answer?.characters.map(({ name }) => name)).toEqual(["Hidden death"])
      expect(answer?.characters[0]).toMatchObject({ birth, death: null })
      expect(JSON.stringify(answer?.characters)).not.toMatch(
        /Secret|777[12]|hidden_?(birth|death|dates)|moderation/i
      )
    }
  })

  it("gives none to those who cannot open the calendar", async () => {
    const draft = await createCalendar(world.id, "draft")
    await character("In a draft", { calendar_id: draft.id })
    expect((await read(gm, draft))?.characters).toHaveLength(1)
    expect(await read(null, draft)).toBeNull()
    expect(await read(other, draft)).toBeNull()
  })

  it("gives none of a banned account's characters, but to itself", async () => {
    const banned = await createUser("Banned")
    try {
      const home = await createWorld(banned)
      const own = await createCalendar(home.id)
      await character("Of a banned account", { calendar_id: own.id }, home.id)
      expect((await read(moderator, own))?.characters).toHaveLength(1)

      const { error } = await admin
        .from("account_bans")
        .insert({ user_id: banned.id, reasons: ["spam"], expires_at: null })
      expect(error).toBeNull()
      expect((await read(banned, own))?.characters).toHaveLength(1)
      expect(await read(null, own)).toBeNull()
      expect((await read(moderator, own))?.characters ?? []).toEqual([])
    } finally {
      await deleteUser(banned)
    }
  })

  it("gives them all, past 1,000", async () => {
    const full = await createWorld(gm)
    const busy = await createCalendar(full.id)
    const { error } = await admin.from("characters").insert(
      Array.from({ length: 1001 }, (_, index) => ({
        name: `Extra ${index}`,
        world_id: full.id,
        calendar_id: busy.id,
        birth,
        hidden: index === 0
      }))
    )
    expect(error).toBeNull()

    const mine = (await read(gm, busy))!.characters
    expect(new Set(mine.map(({ id }) => id)).size).toBe(1001)
    expect((await read(null, busy))!.characters).toHaveLength(1000)
  })
})
