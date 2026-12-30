import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { fetch, setup } from "@nuxt/test-utils/e2e"
import type { Character } from "@@/models/Characters"
import { call } from "../helpers/api"
import {
  admin,
  createCalendar,
  createCharacter,
  createCharacterCategory,
  createSection,
  createUser,
  createWorld,
  deleteUser,
  portraitFiles,
  removePortraitFiles,
  type TestUser
} from "../helpers/supabase"

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
)
const UNKNOWN = 999_999_999

describe("characters in the API", async () => {
  await setup({ host: inject("e2eHost") })

  let gm: TestUser
  let other: TestUser
  let world: { id: number; name: string }
  let calendar: { id: number }
  const characterIds: number[] = []

  const birth = { day: 3, month: 1, year: 1180 }
  const death = { day: 12, month: 2, year: 1241 }
  const details = (extra: object = {}) => ({
    name: "Ilse Varn",
    description: "Harbour master of Corvane",
    hidden: false,
    calendarId: null as number | null,
    birth: null as object | null,
    death: null as object | null,
    hiddenBirth: false,
    hiddenDeath: false,
    wiki: null as string | null,
    ...extra
  })
  const section = (extra: object = {}) => ({
    title: "Story",
    content: "<p>Born at sea.</p>",
    hidden: false,
    ...extra
  })
  const character = async (worldId = world.id, extra: Record<string, unknown> = {}) => {
    const created = await createCharacter(worldId, "Ilse Varn", extra)
    characterIds.push(created.id)
    return created
  }
  const create = (user: TestUser | null, extra: object = {}, worldId = world.id) =>
    call(user, "POST", "/api/characters/create", { ...details(extra), worldId })
  const read = async (user: TestUser | null, id: number): Promise<Character | null> =>
    (await call(user, "GET", `/api/characters/query?id=${id}`)).body.data
  const codes = (res: { body: { data: { errors: { code: string }[] } } }) =>
    res.body.data.errors.map(({ code }) => code)
  const titles = async (user: TestUser | null, id: number) =>
    (await read(user, id))?.sections?.map(({ title }) => title)

  async function upload(
    user: TestUser | null,
    id: number,
    bytes: Uint8Array<ArrayBuffer> = PNG,
    type = "image/png",
    field = "portrait"
  ) {
    const form = new FormData()
    form.append(field, new Blob([bytes], { type }), "portrait")
    const res = await fetch(`/api/characters/${id}/portrait`, {
      method: "POST",
      headers: user ? { cookie: user.cookie } : {},
      body: form
    })
    const text = await res.text()
    return { status: res.status, body: text ? JSON.parse(text) : null }
  }

  beforeAll(async () => {
    ;[gm, other] = await Promise.all([createUser("Alma"), createUser("Other")])
    world = await createWorld(gm)
    calendar = await createCalendar(world.id)
  })

  afterAll(async () => {
    await removePortraitFiles(...characterIds)
    await Promise.all([gm, other].map(deleteUser))
  })

  it("refuses an id that is not a positive number, on every route that takes one", async () => {
    const ofCharacter = "L'identifiant du personnage est manquant ou mal renseigné."
    const ofSection = "L'identifiant de la section est manquant ou mal renseigné."
    const responses = [
      [ofCharacter, await call(gm, "PATCH", "/api/characters/0", details())],
      [ofCharacter, await call(gm, "DELETE", "/api/characters/0")],
      [ofCharacter, await upload(gm, 0)],
      [ofCharacter, await call(gm, "DELETE", "/api/characters/0/portrait")],
      [ofCharacter, await call(gm, "POST", "/api/characters/0/sections", section())],
      [ofCharacter, await call(gm, "PATCH", "/api/characters/0/sections/order", { ids: [1] })],
      [ofSection, await call(gm, "PATCH", "/api/characters/sections/0", section())],
      [ofSection, await call(gm, "DELETE", "/api/characters/sections/0")]
    ] as const
    for (const [message, res] of responses) {
      expect(res.status).toBe(401)
      expect(res.body.message).toBe(message)
      expect(res.body.data.errors).toEqual([
        { path: ["id"], code: "too_small", message: expect.any(String) }
      ])
    }
    expect((await call(gm, "PATCH", "/api/characters/abc", details())).status).toBe(401)
  })

  describe("reading", () => {
    it("gives one character with its sections, world and author", async () => {
      const crew = await createCharacterCategory(world.id, "Crew", { color: "sky" })
      const admirals = await createCharacterCategory(world.id, "admirals", { color: "red" })
      const { id, short_id } = await character(world.id, {
        categoryIds: [crew.id, admirals.id],
        pronouns: "en:she/her, fr:elle",
        description: "Harbour master",
        calendar_id: calendar.id,
        birth,
        wiki: "https://example.com/ilse"
      })
      await createSection(id, "Second", { position: 1 })
      await createSection(id, "First", { position: 0, content: "<p>Hello</p>" })
      await createSection(id, "Secret", { position: 2, hidden: true })

      const { status, body } = await call(null, "GET", `/api/characters/query?shortId=${short_id}`)
      expect(status).toBe(200)
      expect(body.data).toMatchObject({
        id,
        shortId: short_id,
        name: "Ilse Varn",
        pronouns: "en:she/her, fr:elle",
        description: "Harbour master",
        hidden: false,
        calendarId: calendar.id,
        birth,
        death: null,
        wiki: "https://example.com/ilse",
        portraitPath: null,
        categories: [
          { id: admirals.id, name: "admirals", color: "red", hidden: false },
          { id: crew.id, name: "Crew", color: "sky", hidden: false }
        ],
        worldId: world.id,
        world: { id: world.id, name: world.name, gmId: gm.id, state: "published" },
        calendar: { id: calendar.id, today: { day: 10, month: 1, year: 5 } }
      })
      expect(body.data.calendar.months).toHaveLength(3)
      expect(body.data.sections).toEqual([
        { id: expect.any(Number), title: "First", content: "<p>Hello</p>", hidden: false },
        { id: expect.any(Number), title: "Second", content: "", hidden: false }
      ])
      expect(await titles(other, id)).toEqual(["First", "Second"])
      expect(await titles(gm, id)).toEqual(["First", "Second", "Secret"])
    })

    it("gives the GM the public page as visitors see it", async () => {
      const draft = await createCalendar(world.id, "draft")
      const { id, short_id } = await character(world.id, { calendar_id: draft.id, birth })
      await createSection(id, "Secret", { hidden: true })
      const { error } = await admin
        .from("character_hidden_dates")
        .insert({ character_id: id, death })
      expect(error).toBeNull()

      const page = async (user: TestUser | null, shortId = short_id) =>
        (await call(user, "GET", `/api/characters/query?shortId=${shortId}`)).body
      const visitor = await page(null)
      expect(visitor.data).toMatchObject({ id, birth, death: null, calendar: null, sections: [] })
      expect(await page(gm)).toEqual(visitor)
      expect((await read(gm, id))?.death).toEqual(death)

      const { short_id: hidden } = await character(world.id, { hidden: true })
      for (const shortId of [hidden, "no-such-id"]) {
        expect(await page(gm, shortId)).toEqual({ data: null })
      }
    })

    it("shows private characters and those of private worlds to the GM only", async () => {
      const draft = await createWorld(gm, "draft")
      for (const { id } of [
        await character(world.id, { hidden: true }),
        await character(draft.id)
      ]) {
        expect(await read(null, id)).toBeNull()
        expect(await read(other, id)).toBeNull()
        expect((await read(gm, id))?.id).toBe(id)
      }
    })

    it("lists a world's characters as cards, past 1,000 of them", async () => {
      const full = await createWorld(gm)
      const { error } = await admin.from("characters").insert(
        Array.from({ length: 1001 }, (_, index) => ({
          name: `Extra ${index}`,
          world_id: full.id,
          hidden: index === 0
        }))
      )
      expect(error).toBeNull()

      const list = async (user: TestUser | null): Promise<Character[]> =>
        (await call(user, "GET", `/api/characters/query?worldId=${full.id}`)).body.data
      const mine = await list(gm)
      expect(new Set(mine.map(({ id }) => id)).size).toBe(1001)
      expect(mine[0]).toMatchObject({ name: "Extra 0", hidden: true })
      expect(mine[0]).not.toHaveProperty("sections")
      expect(await list(null)).toHaveLength(1000)
    })

    it("gives the last edited first, sections included, and how many there are", async () => {
      const busy = await createWorld(gm)
      const [first, second, third] = [
        await character(busy.id),
        await character(busy.id),
        await character(busy.id, { hidden: true })
      ]
      await createSection(first!.id, "Story")
      const latest = async (user: TestUser | null, count: number) =>
        (await call(user, "GET", `/api/characters/query?worldId=${busy.id}&latest=${count}`)).body
      const ids = ({ data }: { data: Character[] }) => data.map(({ id }) => id)

      const mine = await latest(gm, 2)
      expect(ids(mine)).toEqual([first!.id, third!.id])
      expect(mine.count).toBe(3)

      await call(gm, "PATCH", `/api/characters/${second!.id}`, details())
      expect(ids(await latest(gm, 5))).toEqual([second!.id, first!.id, third!.id])

      const visitors = await latest(null, 5)
      expect(ids(visitors)).toEqual([second!.id, first!.id])
      expect(visitors.count).toBe(2)

      const fourth = await character(busy.id)
      const all = await latest(gm, 3)
      expect(ids(all)).toEqual([fourth.id, second!.id, first!.id])
      expect(all.count).toBe(4)
    })

    it("answers null for a character or a world that is not there", async () => {
      for (const path of ["characters", "worlds"]) {
        const res = await call(gm, "GET", `/api/${path}/query?id=${UNKNOWN}`)
        expect(res.status).toBe(200)
        expect(res.body).toEqual({ data: null })
      }
    })

    it("refuses a query without a world or a character", async () => {
      expect((await call(gm, "GET", "/api/characters/query")).status).toBe(400)
    })
  })

  describe("saving", () => {
    it("creates a character, then replaces its details", async () => {
      const created = await create(gm, { calendarId: calendar.id, birth, death })
      expect(created.status).toBe(200)
      const { id } = created.body
      expect(created.body).toEqual({ id: expect.any(Number) })
      expect(await read(null, id)).toMatchObject({ name: "Ilse Varn", birth, death })

      const patched = await call(
        gm,
        "PATCH",
        `/api/characters/${id}`,
        details({ name: "  Ilse  ", description: null, hidden: true, wiki: "https://example.com" })
      )
      expect(patched.status).toBe(200)
      expect(patched.body).toEqual({ id })
      expect(await read(gm, id)).toMatchObject({
        name: "Ilse",
        description: null,
        hidden: true,
        calendarId: null,
        birth: null,
        death: null,
        wiki: "https://example.com"
      })
    })

    it("saves the pronouns as typed, and keeps them when a save leaves them out", async () => {
      const { body } = await create(gm, { pronouns: "  en:he/him,fr:il/lui " })
      const pronouns = async () => (await read(null, body.id))?.pronouns
      const save = async (extra: object) =>
        expect((await call(gm, "PATCH", `/api/characters/${body.id}`, details(extra))).status).toBe(
          200
        )
      expect(await pronouns()).toBe("en:he/him,fr:il/lui")

      await save({ name: "Ilse" })
      expect(await pronouns()).toBe("en:he/him,fr:il/lui")
      await save({ pronouns: "iel" })
      expect(await pronouns()).toBe("iel")
      await save({ pronouns: null })
      expect(await pronouns()).toBeNull()
    })

    it("saves the categories, and keeps them when a save leaves them out", async () => {
      const [crew, gods] = await Promise.all(
        ["Sailors", "Deities"].map((name) => createCharacterCategory(world.id, name))
      )
      const { body } = await create(gm, { categoryIds: [crew!.id] })
      const categories = async () =>
        (await read(null, body.id))?.categories?.map(({ name }) => name)
      const save = async (extra: object) =>
        expect((await call(gm, "PATCH", `/api/characters/${body.id}`, details(extra))).status).toBe(
          200
        )
      expect(await categories()).toEqual(["Sailors"])

      await save({ name: "Ilse" })
      expect(await categories()).toEqual(["Sailors"])
      await save({ categoryIds: [crew!.id, gods!.id] })
      expect(await categories()).toEqual(["Deities", "Sailors"])
      await save({ categoryIds: [gods!.id] })
      expect(await categories()).toEqual(["Deities"])
      await save({ categoryIds: [] })
      expect(await categories()).toEqual([])
    })

    it("hides categories for one character, and keeps them hidden when a save leaves them out", async () => {
      const [crew, rebels] = await Promise.all(
        ["Sailors", "Rebels"].map((name) => createCharacterCategory(world.id, name))
      )
      const categoryIds = [crew!.id, rebels!.id]
      const { body } = await create(gm, { categoryIds, secretCategoryIds: [rebels!.id] })
      const categories = async (user: TestUser | null) =>
        (await read(user, body.id))?.categories?.map(
          ({ name, secret }) => `${name}${secret ? " (hidden)" : ""}`
        )
      const save = async (extra: object) =>
        expect((await call(gm, "PATCH", `/api/characters/${body.id}`, details(extra))).status).toBe(
          200
        )
      expect(await categories(gm)).toEqual(["Rebels (hidden)", "Sailors"])
      expect(await categories(null)).toEqual(["Sailors"])

      for (const extra of [{ name: "Ilse" }, { categoryIds }]) {
        await save(extra)
        expect(await categories(gm)).toEqual(["Rebels (hidden)", "Sailors"])
      }
      await save({ categoryIds, secretCategoryIds: [crew!.id] })
      expect(await categories(gm)).toEqual(["Rebels", "Sailors (hidden)"])
      expect(await categories(null)).toEqual(["Rebels"])
      await save({ categoryIds, secretCategoryIds: [] })
      expect(await categories(null)).toEqual(["Rebels", "Sailors"])
    })

    it("never tells anyone but the GM about a hidden date", async () => {
      const { body } = await create(gm, { birth, death, hiddenDeath: true })
      const { shortId } = (await read(gm, body.id))!

      expect(await read(gm, body.id)).toMatchObject({
        birth,
        death,
        hiddenBirth: false,
        hiddenDeath: true
      })

      for (const user of [null, other]) {
        for (const query of [`id=${body.id}`, `shortId=${shortId}`, `worldId=${world.id}`]) {
          const res = await call(user, "GET", `/api/characters/query?${query}`)
          const answers: Character[] = [res.body.data].flat()
          const answer = answers.find(({ id }) => id === body.id)
          expect(answer).toMatchObject({ birth, death: null })
          expect(JSON.stringify(res.body)).not.toMatch(/hidden_?(birth|death|dates)|"year":1241/i)
        }
      }

      const list = await call(gm, "GET", `/api/characters/query?worldId=${world.id}`)
      expect(list.body.data.find(({ id }: Character) => id === body.id)).toMatchObject({
        death,
        hiddenDeath: true
      })

      await call(gm, "PATCH", `/api/characters/${body.id}`, details({ birth, death }))
      expect((await read(null, body.id))?.death).toEqual(death)
    })

    it("refuses details that are not valid", async () => {
      const { id } = await character()
      const save = (extra: object) => call(gm, "PATCH", `/api/characters/${id}`, details(extra))

      for (const send of [save, (extra: object) => create(gm, extra)]) {
        const early = await send({ birth: death, death: birth, hiddenDeath: true })
        expect(early.status).toBe(401)
        expect(early.body.data.errors).toEqual([
          {
            path: ["death"],
            code: "death_before_birth",
            message: "Le décès est avant la naissance."
          }
        ])
        for (const extra of [
          { name: " " },
          { pronouns: "a".repeat(121) },
          { description: "a".repeat(161) },
          { wiki: "javascript:alert(1)" },
          { hidden: undefined }
        ]) {
          expect((await send(extra)).status, JSON.stringify(extra)).toBe(401)
        }
      }
    })

    it("refuses the calendar of another world", async () => {
      const elsewhere = await createCalendar((await createWorld(gm)).id)
      const { id } = await character()
      const calendarId = elsewhere.id
      for (const res of [
        await create(gm, { calendarId }),
        await call(gm, "PATCH", `/api/characters/${id}`, details({ calendarId }))
      ]) {
        expect(res.status).toBe(401)
        expect(res.body.data.errors).toEqual([
          { path: ["calendarId"], code: "unknown_calendar", message: expect.any(String) }
        ])
      }
    })

    it("refuses the category of another world", async () => {
      const elsewhere = await createCharacterCategory((await createWorld(gm)).id, "Elsewhere")
      const { id } = await character()
      for (const calendarId of [null, calendar.id]) {
        const extra = { categoryIds: [elsewhere.id], calendarId }
        for (const res of [
          await create(gm, extra),
          await call(gm, "PATCH", `/api/characters/${id}`, details(extra))
        ]) {
          expect(res.status).toBe(401)
          expect(res.body.data.errors).toEqual([
            {
              path: ["categoryIds"],
              code: "unknown_category",
              message: "Une de ces catégories n'est pas dans le monde du personnage."
            }
          ])
        }
      }
    })

    it("stops at 2,000 in a world", async () => {
      const full = await createWorld(gm)
      const { error } = await admin
        .from("characters")
        .insert(
          Array.from({ length: 2000 }, (_, index) => ({ name: `${index}`, world_id: full.id }))
        )
      expect(error).toBeNull()
      const res = await create(gm, {}, full.id)
      expect(res.status).toBe(401)
      expect(codes(res)).toEqual(["too_many_rows"])
    })

    it("keeps other people out", async () => {
      const { id } = await character()
      expect((await create(other)).status).toBe(500)

      const res = await call(other, "PATCH", `/api/characters/${id}`, details({ name: "Mine" }))
      expect(res.status).toBe(401)
      expect(codes(res)).toEqual(["character_not_found"])
      expect((await read(gm, id))?.name).toBe("Ilse Varn")
    })
  })

  describe("sections", () => {
    it("adds them in turn, edits, moves and deletes them", async () => {
      const { id } = await character()
      const add = async (title: string): Promise<number> => {
        const res = await call(gm, "POST", `/api/characters/${id}/sections`, section({ title }))
        expect(res.status).toBe(200)
        expect(res.body).toEqual({ id: expect.any(Number), ...section({ title }) })
        return res.body.id
      }
      const first = await add("First")
      const second = await add("Second")
      const third = await add("Third")
      expect(await titles(null, id)).toEqual(["First", "Second", "Third"])

      const path = `/api/characters/sections/${second}`
      const edit = section({ title: "Secret", content: "", hidden: true })
      expect((await call(gm, "PATCH", path, edit)).body).toEqual({ id: second, ...edit })
      expect(await titles(null, id)).toEqual(["First", "Third"])

      const shown = await call(gm, "PATCH", path, { hidden: false })
      expect(shown.body).toEqual({ id: second, ...edit, hidden: false })
      expect((await call(gm, "PATCH", path, { hidden: true })).status).toBe(200)

      const order = { ids: [third, first, second] }
      const moved = await call(gm, "PATCH", `/api/characters/${id}/sections/order`, order)
      expect(moved.status).toBe(200)
      expect(await titles(gm, id)).toEqual(["Third", "First", "Secret"])

      expect((await call(gm, "DELETE", `/api/characters/sections/${first}`)).status).toBe(204)
      await add("Last")
      expect(await titles(gm, id)).toEqual(["Third", "Secret", "Last"])
    })

    it("refuses an order that is not the whole list", async () => {
      const { id } = await character()
      const stranger = await createSection((await character()).id, "Elsewhere")
      const first = await createSection(id, "First", { position: 0 })
      const second = await createSection(id, "Second", { position: 1 })
      for (const ids of [
        [second.id],
        [second.id, second.id],
        [second.id, first.id, stranger.id],
        [second.id, UNKNOWN]
      ]) {
        const res = await call(gm, "PATCH", `/api/characters/${id}/sections/order`, { ids })
        expect(res.status).toBe(401)
        expect(codes(res)).toEqual(["unknown_section"])
      }
      expect(await titles(gm, id)).toEqual(["First", "Second"])
    })

    it("stops at 20", async () => {
      const { id } = await character()
      await admin.from("character_sections").insert(
        Array.from({ length: 20 }, (_, position) => ({
          character_id: id,
          title: "Old",
          position
        }))
      )
      const res = await call(gm, "POST", `/api/characters/${id}/sections`, section())
      expect(res.status).toBe(401)
      expect(res.body.data.errors).toEqual([
        {
          path: [],
          code: "too_many_rows",
          message: "Un personnage a 20 sections au plus."
        }
      ])
    })

    it("refuses a section that is not valid", async () => {
      const { id } = await character()
      const { id: sectionId } = await createSection(id, "Story")
      for (const extra of [{ title: " " }, { content: "a".repeat(20_001) }, { hidden: null }]) {
        for (const [method, path] of [
          ["POST", `/api/characters/${id}/sections`],
          ["PATCH", `/api/characters/sections/${sectionId}`]
        ] as const) {
          expect((await call(gm, method, path, section(extra))).status).toBe(401)
        }
      }
      expect((await call(gm, "PATCH", `/api/characters/sections/${sectionId}`, {})).status).toBe(
        401
      )
    })

    it("keeps other people out", async () => {
      const { id } = await character()
      const { id: sectionId } = await createSection(id, "Story")
      const path = `/api/characters/sections/${sectionId}`

      expect((await call(other, "POST", `/api/characters/${id}/sections`, section())).status).toBe(
        500
      )
      expect((await call(other, "PATCH", path, section({ title: "Mine" }))).status).toBe(500)
      const order = { ids: [sectionId] }
      expect(
        codes(await call(other, "PATCH", `/api/characters/${id}/sections/order`, order))
      ).toEqual(["unknown_section"])
      for (const user of [null, other]) await call(user, "DELETE", path)
      expect(await titles(gm, id)).toEqual(["Story"])
    })
  })

  describe("portraits", () => {
    it("lets the GM set, replace and remove one", async () => {
      const { id } = await character()
      const first = await upload(gm, id)
      expect(first.status).toBe(200)
      expect(first.body.portraitPath).toMatch(new RegExp(`^${id}/[0-9a-f-]{36}\\.png$`))
      expect((await read(null, id))?.portraitPath).toBe(first.body.portraitPath)

      let last = ""
      for (let turn = 0; turn < 3; turn++) {
        const res = await upload(gm, id)
        expect(res.status).toBe(200)
        last = res.body.portraitPath
      }
      expect(last).not.toBe(first.body.portraitPath)
      expect(await portraitFiles(id)).toEqual([last.split("/")[1]])

      const removed = await call(gm, "DELETE", `/api/characters/${id}/portrait`)
      expect(removed.status).toBe(200)
      expect(removed.body).toEqual({ portraitPath: null })
      expect((await read(gm, id))?.portraitPath).toBeNull()
      expect(await portraitFiles(id)).toEqual([])
    })

    it("refuses what is not a small image", async () => {
      const { id } = await character()
      for (const [bytes, type, field, code] of [
        [PNG, "image/png", "banner", "missing"],
        [PNG, "image/gif", "portrait", "wrong_type"],
        [new Uint8Array(1024 * 1024 + 1), "image/png", "portrait", "too_large"]
      ] as const) {
        const res = await upload(gm, id, bytes, type, field)
        expect(res.status, code).toBe(401)
        expect(codes(res)).toEqual([code])
      }
      expect(await portraitFiles(id)).toEqual([])
    })

    it("keeps other people out", async () => {
      const { id } = await character()
      const { body } = await upload(gm, id)
      expect((await upload(null, id)).status).toBe(403)
      expect((await upload(other, id)).status).toBe(500)
      expect((await call(other, "DELETE", `/api/characters/${id}/portrait`)).status).toBe(500)
      expect(await portraitFiles(id)).toEqual([body.portraitPath.split("/")[1]])
      expect((await read(gm, id))?.portraitPath).toBe(body.portraitPath)
    })
  })

  describe("deleting", () => {
    it("deletes a character with its sections and files, for the GM only", async () => {
      const { id } = await character()
      const { id: sectionId } = await createSection(id, "Story")
      await upload(gm, id)

      for (const user of [null, other]) await call(user, "DELETE", `/api/characters/${id}`)
      expect((await read(gm, id))?.portraitPath).toBeTruthy()
      expect(await portraitFiles(id)).toHaveLength(1)

      expect((await call(gm, "DELETE", `/api/characters/${id}`)).status).toBe(204)
      expect(await read(gm, id)).toBeNull()
      expect(await portraitFiles(id)).toEqual([])
      const { data } = await admin.from("character_sections").select("id").eq("id", sectionId)
      expect(data).toEqual([])
    })

    it("deletes the portraits with their world, for the GM only", async () => {
      const doomed = await createWorld(gm)
      const cast = [await character(doomed.id), await character(doomed.id)]
      for (const { id } of cast) expect((await upload(gm, id)).status).toBe(200)
      const files = async () => (await Promise.all(cast.map(({ id }) => portraitFiles(id)))).flat()

      await call(other, "DELETE", `/api/worlds/${doomed.id}`)
      expect(await files()).toHaveLength(2)

      expect((await call(gm, "DELETE", `/api/worlds/${doomed.id}`)).status).toBeLessThan(300)
      expect(await files()).toEqual([])
    })
  })
})
