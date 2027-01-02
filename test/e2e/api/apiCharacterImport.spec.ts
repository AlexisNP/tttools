import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { setup } from "@nuxt/test-utils/e2e"
import type { Character } from "@@/models/Characters"
import type { Relationship } from "@@/models/Relationships"
import { call } from "../helpers/api"
import {
  admin,
  createCalendar,
  createCharacter,
  createCharacterCategory,
  createRelationship,
  createSection,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

const UNKNOWN = 999_999_999

describe("importing characters and reading them in full", async () => {
  await setup({ host: inject("e2eHost") })

  let gm: TestUser
  let other: TestUser

  const birth = { day: 3, month: 1, year: 1180 }
  const death = { day: 12, month: 2, year: 1241 }
  const sent = (extra: object = {}) => ({
    name: "Ilse Varn",
    pronouns: null as string | null,
    description: null as string | null,
    hidden: false,
    calendarId: null as number | null,
    birth: null as object | null,
    death: null as object | null,
    hiddenBirth: false,
    hiddenDeath: false,
    wiki: null as string | null,
    categories: [] as object[],
    sections: [] as object[],
    relationships: [] as object[],
    ...extra
  })
  const load = (
    user: TestUser | null,
    worldId: number,
    characters: unknown,
    categories: unknown = []
  ) => call(user, "POST", `/api/worlds/${worldId}/characters`, { categories, characters })
  const full = async (user: TestUser | null, worldId: number): Promise<Character[]> =>
    (await call(user, "GET", `/api/characters/query?worldId=${worldId}&full=true`)).body.data
  const errors = (res: { body: { data: { errors: { path: unknown[]; code: string }[] } } }) =>
    res.body.data.errors.map(({ path, code }) => [path.join("."), code])
  const linksOf = (relationships?: Relationship[]) =>
    relationships?.map(({ name, hidden, target }) => [name, hidden, target.type, target.id])

  beforeAll(async () => {
    ;[gm, other] = await Promise.all([createUser("Alma"), createUser("Other")])
  })

  afterAll(() => Promise.all([gm, other].map(deleteUser)))

  it("creates everything, and gives it back in full", async () => {
    const world = await createWorld(gm)
    const [calendar, sailors, here] = await Promise.all([
      createCalendar(world.id),
      createCharacterCategory(world.id, "Sailors", { color: "red" }),
      createCharacter(world.id, "Already here")
    ])

    const res = await load(
      gm,
      world.id,
      [
        sent({
          name: " Ilse Varn ",
          pronouns: "en:she/her",
          description: "Harbour master",
          calendarId: calendar.id,
          birth,
          death,
          hiddenDeath: true,
          wiki: "https://example.com/ilse",
          categories: [
            { category: 0, secret: true },
            { category: 1, secret: false }
          ],
          sections: [
            { title: "Story", content: "<p>Born at sea.</p>", hidden: false },
            { title: "Plot", content: "", hidden: true }
          ],
          relationships: [
            { name: "sister", hidden: true, character: 1 },
            { name: "ally", hidden: false, color: "sky", characterId: here.id },
            { name: "patron", hidden: false, category: 0 }
          ]
        }),
        sent({
          name: "Mira",
          hidden: true,
          relationships: [{ name: "sister", hidden: false, character: 0 }]
        })
      ],
      [
        { name: "Crew", color: "sky", hidden: false },
        { name: "SAILORS", color: "green", hidden: true }
      ]
    )
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ ids: [expect.any(Number), expect.any(Number)] })
    const [ilse, mira] = res.body.ids as [number, number]

    const list = await full(gm, world.id)
    expect(list.map(({ id }) => id)).toEqual([here.id, ilse, mira])
    expect(list[1]).toMatchObject({
      name: "Ilse Varn",
      pronouns: "en:she/her",
      description: "Harbour master",
      hidden: false,
      calendarId: calendar.id,
      birth,
      death,
      hiddenBirth: false,
      hiddenDeath: true,
      wiki: "https://example.com/ilse",
      portraitPath: null,
      moderation: null,
      categories: [
        { name: "Crew", color: "sky", hidden: false, secret: true },
        { id: sailors.id, name: "Sailors", color: "red", hidden: false }
      ],
      sections: [
        { title: "Story", content: "<p>Born at sea.</p>", hidden: false },
        { title: "Plot", content: "", hidden: true }
      ]
    })
    const crew = list[1]!.categories![0]!.id
    expect(list[1]!.relationships!.map(({ color }) => color)).toEqual([null, "sky", null])
    expect(linksOf(list[1]!.relationships)).toEqual([
      ["sister", true, "character", mira],
      ["ally", false, "character", here.id],
      ["patron", false, "category", crew]
    ])
    expect(list[2]).toMatchObject({ name: "Mira", hidden: true, sections: [] })
    expect(linksOf(list[2]!.relationships)).toEqual([["sister", false, "character", ilse]])

    const {
      maps: _maps,
      world: _world,
      worldId: _worldId,
      ...alone
    } = (await call(gm, "GET", `/api/characters/query?id=${ilse}`)).body.data
    expect(list[1]).toEqual(alone)
  })

  it("refuses what is not valid, and creates nothing", async () => {
    const [world, elsewhere] = await Promise.all([createWorld(gm), createWorld(gm)])
    const [stranger, foreign] = await Promise.all([
      createCharacter(elsewhere.id, "Stranger"),
      createCalendar(elsewhere.id)
    ])
    const crew = [{ name: "Crew", hidden: false }]
    const ally = { name: "ally", hidden: false }
    const refusal = async (second: object, categories: unknown = crew) => {
      const res = await load(gm, world.id, [sent({ name: "First" }), sent(second)], categories)
      expect(res.status).toBe(401)
      return errors(res)
    }

    expect(errors(await load(gm, world.id, []))).toEqual([["characters", "too_small"]])
    expect(await refusal({ name: " " })).toEqual([["characters.1.name", "too_small"]])
    expect(await refusal({ hidden: undefined })).toEqual([["characters.1.hidden", "invalid_type"]])
    expect(await refusal({ birth: death, death: birth })).toEqual([
      ["characters.1.death", "custom"]
    ])
    expect(await refusal({ categories: [{ category: 1, secret: false }] })).toEqual([
      ["characters.1.categories.0", "custom"]
    ])
    expect(await refusal({ relationships: [{ ...ally, character: 1 }] })).toEqual([
      ["characters.1.relationships.0", "custom"]
    ])
    expect(await refusal({}, [...crew, ...crew])).toEqual([["categories.1.name", "custom"]])

    const deleted = [["characters", "unknown_target"]]
    expect(await refusal({ calendarId: foreign.id })).toEqual(deleted)
    expect(await refusal({ calendarId: UNKNOWN })).toEqual(deleted)
    expect(await refusal({ relationships: [{ ...ally, characterId: stranger.id }] })).toEqual(
      deleted
    )
    expect(await refusal({ relationships: [{ ...ally, characterId: UNKNOWN }] })).toEqual(deleted)

    expect(await full(gm, world.id)).toEqual([])
    const { body } = await call(gm, "GET", `/api/worlds/${world.id}/character-categories`)
    expect(body.data).toEqual([])
  })

  it("stops at 2,000 characters and 50 categories in a world", async () => {
    const [crowded, sorted] = await Promise.all([createWorld(gm), createWorld(gm)])
    const [{ error: charactersError }, { error: categoriesError }] = await Promise.all([
      admin.from("characters").insert(
        Array.from({ length: 1999 }, (_, index) => ({
          name: `Extra ${index}`,
          world_id: crowded.id,
          hidden: false
        }))
      ),
      admin
        .from("character_categories")
        .insert(
          Array.from({ length: 50 }, (_, index) => ({ name: `C${index}`, world_id: sorted.id }))
        )
    ])
    expect(charactersError ?? categoriesError).toBeNull()

    expect(errors(await load(gm, crowded.id, [sent(), sent()]))).toEqual([
      ["characters", "too_many_rows"]
    ])
    expect((await load(gm, crowded.id, [sent()])).status).toBe(200)

    const inCategory = [sent({ categories: [{ category: 0, secret: false }] })]
    expect(errors(await load(gm, sorted.id, inCategory, [{ name: "New" }]))).toEqual([
      ["categories", "too_many_rows"]
    ])
    expect((await load(gm, sorted.id, inCategory, [{ name: "c49" }])).status).toBe(200)

    const ids = (await full(gm, crowded.id)).map(({ id }) => id)
    expect(new Set(ids).size).toBe(2000)
  })

  it("keeps other people out", async () => {
    const world = await createWorld(gm)

    expect((await load(null, world.id, [sent()])).status).toBe(403)
    expect(errors(await load(other, world.id, [sent()]))).toEqual([["id", "world_not_found"]])
    expect(errors(await load(gm, UNKNOWN, [sent()]))).toEqual([["id", "world_not_found"]])
    expect(errors(await load(gm, 0, [sent()]))).toEqual([["id", "too_small"]])
    expect(await full(gm, world.id)).toEqual([])
  })

  it("gives others only what they may see of a world in full", async () => {
    const [world, draft] = await Promise.all([createWorld(gm), createWorld(gm, "draft")])
    const [open, unseen, secretCategory] = await Promise.all([
      createCharacterCategory(world.id, "Crew"),
      createCharacterCategory(world.id, "Secret circle"),
      createCharacterCategory(world.id, "Secret order", { hidden: true })
    ])
    const [shown, hidden] = await Promise.all([
      createCharacter(world.id, "Shown", {
        categoryIds: [open.id, unseen.id],
        secretCategoryIds: [unseen.id]
      }),
      createCharacter(world.id, "Secret Grey", { hidden: true }),
      createCharacter(world.id, "Secret Joss", { categoryIds: [secretCategory.id] }),
      createCharacter(draft.id, "Secret draft")
    ])
    await Promise.all([
      admin.from("character_hidden_dates").insert({ character_id: shown.id, death }),
      createSection(shown.id, "Story", { content: "<p>Known.</p>" }),
      createSection(shown.id, "Secret plot", { content: "<p>Secret.</p>", hidden: true }),
      createRelationship(shown.id, { categoryId: open.id }, "patron"),
      createRelationship(shown.id, { categoryId: open.id }, "Secret spy", { hidden: true }),
      createRelationship(shown.id, { categoryId: unseen.id }, "Secret member"),
      createRelationship(shown.id, { characterId: hidden.id }, "Secret mentor")
    ])

    expect(await full(gm, world.id)).toHaveLength(3)
    expect((await full(gm, world.id)).find(({ id }) => id === shown.id)).toMatchObject({
      death,
      hiddenDeath: true,
      categories: [{ name: "Crew" }, { name: "Secret circle", secret: true }]
    })

    for (const user of [null, other]) {
      const list = await full(user, world.id)
      expect(list.map(({ name }) => name)).toEqual(["Shown"])
      expect(list[0]).toMatchObject({ death: null, categories: [{ name: "Crew" }] })
      expect(list[0]!.sections?.map(({ title }) => title)).toEqual(["Story"])
      expect(list[0]!.relationships?.map(({ name }) => name)).toEqual(["patron"])
      expect(JSON.stringify(list)).not.toMatch(/secret|1241|hiddenDeath/i)
      expect(await full(user, draft.id)).toEqual([])
    }
  })
})
