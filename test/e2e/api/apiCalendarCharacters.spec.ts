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
  createCharacterCategory,
  createEvent,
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

  it("gives those of this calendar, dated or not, and what their card needs", async () => {
    const elsewhere = await createCalendar(world.id)
    const crew = await createCharacterCategory(world.id, "Crew", { color: "sky" })
    const [shown] = await Promise.all([
      character("Ilse", {
        pronouns: "en:she/her, fr:elle",
        description: "Harbour master",
        wiki: "https://example.com/ilse",
        categoryIds: [crew.id]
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
    expect(visitor?.characters.map(({ name }) => name).toSorted()).toEqual(["Ilse", "Undated"])
    expect(visitor?.characters.filter(({ id }) => id === shown.id)).toEqual([
      {
        id: shown.id,
        shortId: shown.short_id,
        name: "Ilse",
        pronouns: "en:she/her, fr:elle",
        description: "Harbour master",
        hidden: false,
        birth,
        death,
        portraitPath,
        categories: [{ id: crew.id, name: "Crew", color: "sky", hidden: false }]
      }
    ])
    expect((await read(gm))?.characters.map(({ name }) => name).toSorted()).toEqual([
      "Ilse",
      "Undated"
    ])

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
      add("Hidden birth", { birth: null, death: null }),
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
      const seen = (id: number) => answer?.characters.find((one) => one.id === id)
      expect(answer?.characters).toHaveLength(2)
      expect(seen(noDeath.id)).toMatchObject({ birth, death: null })
      expect(seen(noBirth.id)).toMatchObject({ birth: null, death: null })
      expect(JSON.stringify(answer?.characters)).not.toMatch(
        /Secret|777[12]|hidden_?(birth|death|dates)|moderation/i
      )
    }
  })

  it("tells the GM alone about a category hidden for a character", async () => {
    const secrets = await createCalendar(world.id)
    const [open, unseen] = await Promise.all([
      createCharacterCategory(world.id, "Merchants"),
      createCharacterCategory(world.id, "Unseen")
    ])
    await character("Joss", {
      calendar_id: secrets.id,
      categoryIds: [open.id, unseen.id],
      secretCategoryIds: [unseen.id]
    })
    const merchants = { id: open.id, name: "Merchants", color: "white", hidden: false }

    expect((await read(gm, secrets))?.characters[0]?.categories).toEqual([
      merchants,
      { id: unseen.id, name: "Unseen", color: "white", hidden: false, secret: true }
    ])
    for (const user of [null, other, moderator]) {
      expect((await read(user, secrets))?.characters[0]?.categories).toEqual([merchants])
    }
  })

  it("gives those its events mention, each reader only the ones they may see", async () => {
    const [tale, elsewhere, otherWorld] = await Promise.all([
      createCalendar(world.id),
      createCalendar(world.id),
      createWorld(gm)
    ])
    const add = (name: string, extra: object = {}, worldId = world.id) =>
      createCharacter(worldId, name, { calendar_id: null, birth: null, death: null, ...extra })
    const [dated, undated, abroad, secret, moderated, foreign] = await Promise.all([
      add("Dated", { calendar_id: tale.id, birth }),
      add("Undated", { calendar_id: tale.id }),
      add("Abroad", { calendar_id: elsewhere.id, birth }),
      add("Private", { hidden: true, birth }),
      add("Moderated", { moderation_hidden_at: new Date().toISOString() }),
      add("Foreign", {}, otherWorld.id)
    ])
    await Promise.all([undated, abroad].map(({ id }) => hideDates(id, { death })))
    const everyone = [dated, undated, abroad, secret, moderated, foreign]
    const mention = ({ short_id, name }: { short_id: string; name: string }) =>
      `<span data-character="${short_id}">${name}</span>`
    const description = `<p>${everyone.map(mention).join(", ")}, ${mention(undated)}</p>`
    await createEvent(tale.id, "Gathering", undefined, { description })
    await createEvent(tale.id, "Without a description")

    const readTale = async (user: TestUser | null) => {
      const answer = await call(user, "GET", `/api/calendars/query?full=true&id=${tale.id}`)
      const { events, characters, mentionedCharacters, world: home } = answer.body.data
      return {
        text: JSON.stringify(answer.body),
        description: events.find((event: { title: string }) => event.title === "Gathering")
          .description as string,
        characters: (characters as CalendarCharacter[]).map(({ name }) => name),
        mentioned: (mentionedCharacters as CalendarCharacter[]).toSorted((a, b) => a.id - b.id),
        count: home.characterNb[0].count as number
      }
    }

    const own = await readTale(gm)
    expect(own.description).toBe(description)
    expect(own.characters.toSorted()).toEqual(["Dated", "Undated"])
    expect(new Set(own.mentioned.map(({ name }) => name))).toEqual(
      new Set(["Abroad", "Private", "Moderated"])
    )
    const ofGm = (id: number) => own.mentioned.find((one) => one.id === id)
    expect(ofGm(abroad.id)).toMatchObject({ birth, death, hiddenDeath: true })
    expect(ofGm(secret.id)).toMatchObject({ hidden: true })
    expect(ofGm(moderated.id)?.moderation?.hiddenAt).toEqual(expect.any(String))

    const cards = async (user: TestUser | null) =>
      (await call(user, "GET", `/api/characters/query?worldId=${world.id}`)).body
        .data as CalendarCharacter[]
    const ownCard = (await cards(gm)).find(({ id }) => id === moderated.id)
    expect(ownCard?.moderation?.hiddenAt).toEqual(expect.any(String))

    for (const user of [null, other]) {
      const shown = await cards(user)
      expect(shown.map(({ id }) => id)).not.toContain(moderated.id)
      expect(shown.every(({ moderation }) => !moderation)).toBe(true)

      const visitor = await readTale(user)
      expect(visitor.description).toBe(
        `<p>${mention(dated)}, ${mention(undated)}, ${mention(abroad)}, Private, Moderated, Foreign, ${mention(undated)}</p>`
      )
      expect(visitor.mentioned.map(({ name }) => name)).toEqual(["Abroad"])
      expect(visitor.characters.toSorted()).toEqual(["Dated", "Undated"])
      expect(visitor.mentioned.map(({ death }) => death)).toEqual([null])
      for (const { short_id } of [secret, moderated, foreign]) {
        expect(visitor.text).not.toContain(short_id)
      }
      expect(visitor.count).toBeLessThan(own.count)
    }
  })

  it("gives those mentioned past one request's ids", async () => {
    const crowded = await createWorld(gm)
    const busy = await createCalendar(crowded.id)
    const { data, error } = await admin
      .from("characters")
      .insert(
        Array.from({ length: 205 }, (_, index) => ({
          name: `Guest ${index}`,
          world_id: crowded.id,
          hidden: false
        }))
      )
      .select("short_id")
    expect(error).toBeNull()
    const spans = data!.map(({ short_id }) => `<span data-character="${short_id}">G</span>`)
    const groups = Array.from({ length: 5 }, (_, group) => spans.slice(group * 41, group * 41 + 41))
    await Promise.all(
      groups.map((group, index) =>
        createEvent(busy.id, `Feast ${index}`, undefined, { description: group.join("") })
      )
    )

    const answer = await call(null, "GET", `/api/calendars/query?full=true&id=${busy.id}`)
    expect(answer.body.data.mentionedCharacters).toHaveLength(205)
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
