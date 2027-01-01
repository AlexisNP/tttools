import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { setup } from "@nuxt/test-utils/e2e"
import type { Category } from "@@/models/Category"
import type { Character } from "@@/models/Characters"
import { call } from "../helpers/api"
import {
  createCalendar,
  createCharacter,
  createCharacterCategory,
  createEvent,
  createRelationship,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

const UNKNOWN = 999_999_999

describe("character categories in the API", async () => {
  await setup({ host: inject("e2eHost") })

  let gm: TestUser
  let other: TestUser

  const path = (worldId: number) => `/api/worlds/${worldId}/character-categories`
  const save = (user: TestUser | null, worldId: number, categories: unknown) =>
    call(user, "PUT", path(worldId), { categories })
  const list = async (user: TestUser | null, worldId: number): Promise<Category[]> =>
    (await call(user, "GET", path(worldId))).body.data
  const change = (user: TestUser | null, worldId: number, ids: number[], changes: object) =>
    call(user, "PATCH", `/api/worlds/${worldId}/characters`, { ids, changes })
  const cards = async (user: TestUser | null, worldId: number): Promise<Character[]> =>
    (await call(user, "GET", `/api/characters/query?worldId=${worldId}`)).body.data
  const errors = (res: { body: { data: { errors: { path: unknown[]; code: string }[] } } }) =>
    res.body.data.errors.map(({ path, code }) => [path.join("."), code])

  beforeAll(async () => {
    ;[gm, other] = await Promise.all([createUser("Alma"), createUser("Other")])
  })

  afterAll(() => Promise.all([gm, other].map(deleteUser)))

  it("adds, renames, hides and deletes in one save, sorted by name", async () => {
    const { id } = await createWorld(gm)
    const first = await save(gm, id, [
      { name: " Équipage ", color: "sky" },
      { name: "Zélotes" },
      { name: "dieux", color: "amber" }
    ])
    expect(first.status).toBe(200)
    expect(first.body).toEqual({
      data: [
        { id: expect.any(Number), name: "dieux", color: "amber", hidden: false },
        { id: expect.any(Number), name: "Équipage", color: "sky", hidden: false },
        { id: expect.any(Number), name: "Zélotes", color: "black", hidden: false }
      ]
    })
    const [gods, crew, zealots] = first.body.data as Category[]
    const [sailor, priest] = await Promise.all([
      createCharacter(id, "Sailor", { categoryIds: [crew!.id!, gods!.id!] }),
      createCharacter(id, "Priest", { categoryIds: [zealots!.id!] })
    ])

    const second = await save(gm, id, [
      { ...gods, name: "Équipage" },
      { ...crew, name: "Dieux", hidden: true },
      { name: "Marchands", color: "emerald" }
    ])
    expect(second.body.data).toEqual([
      { ...crew, name: "Dieux", hidden: true },
      { ...gods, name: "Équipage" },
      { id: expect.any(Number), name: "Marchands", color: "emerald", hidden: false }
    ])
    expect(await list(gm, id)).toEqual(second.body.data)

    const mine = await cards(gm, id)
    const namesOf = (id: number) =>
      mine.find((one) => one.id === id)?.categories?.map(({ name }) => name)
    expect(namesOf(sailor.id)).toEqual(["Dieux", "Équipage"])
    expect(namesOf(priest.id)).toEqual([])
  })

  it("refuses a list that is not valid, and keeps the stored one", async () => {
    const [{ id }, elsewhere] = await Promise.all([createWorld(gm), createWorld(gm)])
    const [crew, foreign] = await Promise.all([
      createCharacterCategory(id, "Crew"),
      createCharacterCategory(elsewhere.id, "Elsewhere")
    ])
    const many = Array.from({ length: 51 }, (_, index) => ({ name: `C${index}` }))

    for (const [categories, expected] of [
      [[{ name: " " }], [["categories.0.name", "too_small"]]],
      [[{ name: "Crew" }, { name: " crew" }], [["categories.1.name", "custom"]]],
      [many, [["categories", "too_big"]]],
      [undefined, [["categories", "invalid_type"]]],
      [[{ id: foreign.id, name: "Crew" }], [["categories", "unknown_category"]]],
      [[{ id: UNKNOWN, name: "Crew" }], [["categories", "unknown_category"]]]
    ] as const) {
      const res = await save(gm, id, categories)
      expect(res.status).toBe(401)
      expect(errors(res)).toEqual(expected)
    }
    expect((await list(gm, id)).map((category) => category.id)).toEqual([crew.id])
  })

  it("keeps other people out", async () => {
    const { id } = await createWorld(gm)
    const [crew, forgers, sailor] = await Promise.all([
      createCharacterCategory(id, "Crew"),
      createCharacterCategory(id, "Forgers", { hidden: true }),
      createCharacter(id, "Sailor")
    ])

    for (const [method, route, body] of [
      ["GET", path(id)],
      ["PUT", path(id), { categories: [] }],
      ["PATCH", `/api/worlds/${id}/characters`, { ids: [sailor.id], changes: { hidden: true } }]
    ] as const) {
      expect((await call(null, method, route, body)).status, method).toBe(403)
    }

    for (const worldId of [id, UNKNOWN]) {
      const res = await save(other, worldId, [])
      expect(res.status).toBe(401)
      expect(errors(res)).toEqual([["id", "world_not_found"]])
    }
    const changed = await change(other, id, [sailor.id], { hidden: true })
    expect(changed.status).toBe(401)
    expect(errors(changed)).toEqual([["ids", "unknown_character"]])

    expect((await list(other, id)).map((category) => category.id)).toEqual([crew.id])
    expect((await list(gm, id)).map((category) => category.id)).toEqual([crew.id, forgers.id])
    expect((await cards(gm, id))[0]).toMatchObject({ hidden: false, categories: [] })
  })

  it("refuses an id that is not a positive number", async () => {
    for (const res of [
      await call(gm, "GET", path(0)),
      await save(gm, 0, []),
      await change(gm, 0, [1], { hidden: true })
    ]) {
      expect(res.status).toBe(401)
      expect(res.body.message).toBe("L'identifiant du monde est manquant ou mal renseigné.")
    }
  })

  it("changes several characters at once, or none", async () => {
    const [{ id }, elsewhere] = await Promise.all([createWorld(gm), createWorld(gm)])
    const [crew, gods, foreign] = await Promise.all([
      createCharacterCategory(id, "Crew"),
      createCharacterCategory(id, "Gods"),
      createCharacterCategory(elsewhere.id, "Elsewhere")
    ])
    const [first, second, third, stranger] = await Promise.all([
      createCharacter(id, "First", { hidden: true, categoryIds: [gods.id] }),
      createCharacter(id, "Second"),
      createCharacter(id, "Third"),
      createCharacter(elsewhere.id, "Stranger")
    ])
    const state = async () =>
      Object.fromEntries(
        (await cards(gm, id)).map(({ name, hidden, categories }) => [
          name,
          [...categories!.map((category) => category.name), hidden]
        ])
      )

    const given = await change(gm, id, [first.id, second.id, first.id], {
      addCategoryIds: [crew.id]
    })
    expect(given.status).toBe(200)
    expect(given.body).toEqual({ updated: 2 })
    expect(await state()).toEqual({
      First: ["Crew", "Gods", true],
      Second: ["Crew", false],
      Third: [false]
    })

    await change(gm, id, [second.id, third.id], {
      addCategoryIds: [gods.id],
      removeCategoryIds: [crew.id],
      hidden: true
    })
    const after = { First: ["Crew", "Gods", true], Second: ["Gods", true], Third: ["Gods", true] }
    expect(await state()).toEqual(after)

    for (const [ids, changes, expected] of [
      [[first.id, stranger.id], { hidden: false }, ["ids", "unknown_character"]],
      [[first.id, UNKNOWN], { hidden: false }, ["ids", "unknown_character"]],
      [[first.id], { addCategoryIds: [foreign.id] }, ["changes", "unknown_category"]],
      [[first.id], { removeCategoryIds: [foreign.id] }, ["changes", "unknown_category"]],
      [
        [first.id],
        { addCategoryIds: [crew.id], removeCategoryIds: [crew.id] },
        ["changes.removeCategoryIds", "custom"]
      ],
      [[], { hidden: false }, ["ids", "too_small"]],
      [[first.id], {}, ["changes", "custom"]],
      [[first.id], { hidden: false, name: "Mine" }, ["changes", "unrecognized_keys"]]
    ] as const) {
      const res = await change(gm, id, [...ids], changes)
      expect(res.status).toBe(401)
      expect(errors(res)).toEqual([expected])
    }
    expect(await state()).toEqual(after)
  })

  it("gives a character 10 categories at most", async () => {
    const { id } = await createWorld(gm)
    const categories = await Promise.all(
      Array.from({ length: 11 }, (_, index) => createCharacterCategory(id, `C${index}`))
    )
    const ids = categories.map((category) => category.id)
    const [full, empty] = await Promise.all([
      createCharacter(id, "Full", { categoryIds: ids.slice(0, 10) }),
      createCharacter(id, "Empty")
    ])
    const res = await change(gm, id, [empty.id, full.id], { addCategoryIds: ids.slice(10) })
    expect(res.status).toBe(401)
    expect(errors(res)).toEqual([["changes.addCategoryIds", "too_many_rows"]])
    expect((await cards(gm, id)).map((card) => card.categories!.length).toSorted()).toEqual([0, 10])

    const swapped = await change(gm, id, [empty.id, full.id], {
      addCategoryIds: ids.slice(10),
      removeCategoryIds: ids.slice(0, 1)
    })
    expect(swapped.status).toBe(200)
  })

  it("tells nobody but the GM about a private category and its characters", async () => {
    const world = await createWorld(gm)
    const calendar = await createCalendar(world.id)
    const [crew, forgers] = await Promise.all([
      createCharacterCategory(world.id, "Crew"),
      createCharacterCategory(world.id, "Secret forgers", { hidden: true })
    ])
    const dates = { calendar_id: calendar.id, birth: { day: 3, month: 1, year: 1180 } }
    const [sailor, forger, mentioned] = await Promise.all([
      createCharacter(world.id, "Sailor", { ...dates, categoryIds: [crew.id] }),
      createCharacter(world.id, "Secret Joss", { ...dates, categoryIds: [crew.id, forgers.id] }),
      createCharacter(world.id, "Secret Grey", { categoryIds: [forgers.id] })
    ])
    await createEvent(calendar.id, "Gathering", undefined, {
      description: `<p><span data-character="${mentioned.short_id}">Someone</span></p>`
    })

    const routes = [
      `/api/characters/query?worldId=${world.id}`,
      `/api/characters/query?worldId=${world.id}&latest=5`,
      `/api/characters/query?worldId=${world.id}&asVisitor=true`,
      `/api/characters/query?id=${sailor.id}`,
      `/api/characters/query?shortId=${sailor.short_id}`,
      `/api/calendars/query?full=true&id=${calendar.id}`,
      `/api/users/${gm.id}`
    ]
    for (const user of [null, other]) {
      const answers = await Promise.all(routes.map((route) => call(user, "GET", route)))
      for (const [index, { status, body }] of answers.entries()) {
        expect(status, routes[index]).toBe(200)
        const text = JSON.stringify(body)
        expect(text, routes[index]).not.toContain("Secret")
        expect(text, routes[index]).not.toContain(forger.short_id)
        expect(text, routes[index]).not.toContain(mentioned.short_id)
      }
      expect(JSON.stringify(answers[0]!.body)).toContain('"name":"Crew"')
      expect(answers[1]!.body.count).toBe(1)

      for (const { id, short_id } of [forger, mentioned]) {
        for (const query of [`id=${id}`, `shortId=${short_id}`]) {
          expect((await call(user, "GET", `/api/characters/query?${query}`)).body).toEqual({
            data: null
          })
        }
      }
    }

    const mine = await cards(gm, world.id)
    expect(mine).toHaveLength(3)
    expect(mine.find(({ id }) => id === forger.id)).toMatchObject({
      hidden: false,
      categories: [{ name: "Crew" }, { name: "Secret forgers", hidden: true }]
    })
    const asVisitor = await call(gm, "GET", routes[2]!)
    expect(asVisitor.body.data.map(({ id }: Character) => id)).toEqual([sailor.id])
    const full = (await call(gm, "GET", routes[5]!)).body.data
    expect(full.characters).toHaveLength(2)
    expect(full.mentionedCharacters[0]).toMatchObject({ categories: [{ hidden: true }] })
  })

  it("tells nobody but the GM that a character has a category hidden for them", async () => {
    const world = await createWorld(gm)
    const calendar = await createCalendar(world.id)
    const [traders, rebels, spies, traitors] = await Promise.all(
      ["Traders", "Rebels", "Spies", "Traitors"].map((name) =>
        createCharacterCategory(world.id, name, { hidden: name === "Traitors" })
      )
    )
    const dates = { calendar_id: calendar.id, birth: { day: 3, month: 1, year: 1180 } }
    const [joss, mira, tobin] = await Promise.all([
      createCharacter(world.id, "Joss", {
        ...dates,
        categoryIds: [traders!.id, rebels!.id, spies!.id, traitors!.id],
        secretCategoryIds: [rebels!.id, spies!.id, traitors!.id]
      }),
      createCharacter(world.id, "Mira", { ...dates, categoryIds: [rebels!.id] }),
      createCharacter(world.id, "Tobin", {
        categoryIds: [traders!.id, spies!.id, traitors!.id],
        secretCategoryIds: [spies!.id, traitors!.id]
      })
    ])
    await createEvent(calendar.id, "Gathering", undefined, {
      description: `<p><span data-character="${tobin!.short_id}">Someone</span></p>`
    })

    const single = [`id=${joss!.id}`, `shortId=${joss!.short_id}`]
    const lists = [
      `/api/characters/query?worldId=${world.id}`,
      `/api/characters/query?worldId=${world.id}&latest=5`,
      `/api/characters/query?worldId=${world.id}&asVisitor=true`,
      `/api/calendars/query?full=true&id=${calendar.id}`,
      `/api/users/${gm.id}`
    ]
    const routes = [...single.map((query) => `/api/characters/query?${query}`), ...lists]
    for (const user of [null, other]) {
      const answers = await Promise.all(routes.map((route) => call(user, "GET", route)))
      for (const [index, { status, body }] of answers.entries()) {
        expect(status, routes[index]).toBe(200)
        const text = JSON.stringify(body)
        expect(text, routes[index]).toContain('"Joss"')
        expect(text, routes[index]).toContain('"Traders"')
        expect(text, routes[index]).not.toContain("Spies")
        expect(text, routes[index]).not.toContain("Traitors")
        expect(text, routes[index]).not.toContain('"secret"')
        expect(text, routes[index]).not.toContain("categoryLinks")
        if (index < single.length) expect(text, routes[index]).not.toContain("Rebels")
      }
      const shown = answers[single.length]!.body.data as Character[]
      const names = (id: number) =>
        shown.find((one) => one.id === id)?.categories?.map(({ name }) => name)
      expect(names(joss!.id)).toEqual(["Traders"])
      expect(names(mira!.id)).toEqual(["Rebels"])
    }

    const own = (await cards(gm, world.id)).find(({ id }) => id === joss!.id)
    expect(own?.categories).toEqual([
      { id: rebels!.id, name: "Rebels", color: "white", hidden: false, secret: true },
      { id: spies!.id, name: "Spies", color: "white", hidden: false, secret: true },
      { id: traders!.id, name: "Traders", color: "white", hidden: false },
      { id: traitors!.id, name: "Traitors", color: "white", hidden: true, secret: true }
    ])
    const asVisitor = (await call(gm, "GET", lists[2]!)).body.data as Character[]
    expect(JSON.stringify(asVisitor)).not.toContain("Spies")
    expect(JSON.stringify(asVisitor)).not.toContain("Traitors")
    expect(asVisitor.map(({ id }) => id)).toContain(joss!.id)

    expect(
      (
        await change(gm, world.id, [joss!.id, mira!.id], {
          addCategoryIds: [traders!.id, rebels!.id]
        })
      ).status
    ).toBe(200)
    const after = await cards(gm, world.id)
    const hiddenOnes = (id: number) =>
      after
        .find((one) => one.id === id)
        ?.categories?.flatMap(({ name, secret }) => (secret ? name : []))
    expect(hiddenOnes(joss!.id)).toEqual(["Rebels", "Spies", "Traitors"])
    expect(hiddenOnes(mira!.id)).toEqual([])
  })

  it("makes a character private once their private category is shown on them", async () => {
    const world = await createWorld(gm)
    const traitors = await createCharacterCategory(world.id, "Traitors", { hidden: true })
    const [joss, mira] = await Promise.all([
      createCharacter(world.id, "Joss", {
        categoryIds: [traitors.id],
        secretCategoryIds: [traitors.id]
      }),
      createCharacter(world.id, "Mira")
    ])
    await createRelationship(mira.id, { characterId: joss.id }, "sister")
    const names = async (user: TestUser | null) =>
      (await cards(user, world.id)).map(({ name }) => name).toSorted()
    const isJossPrivate = async () =>
      (await call(gm, "GET", `/api/characters/query?id=${mira.id}`)).body.data.relationships[0]
        .target.isPrivate

    expect(await names(null)).toEqual(["Joss", "Mira"])
    expect(await isJossPrivate()).toBe(false)

    const res = await call(gm, "PATCH", `/api/characters/${joss.id}`, {
      name: "Joss",
      pronouns: null,
      description: null,
      hidden: false,
      categoryIds: [traitors.id],
      secretCategoryIds: [],
      calendarId: null,
      birth: null,
      death: null,
      hiddenBirth: false,
      hiddenDeath: false,
      wiki: null
    })
    expect(res.status).toBe(200)
    expect(await names(null)).toEqual(["Mira"])
    expect(await names(other)).toEqual(["Mira"])
    expect(await names(gm)).toEqual(["Joss", "Mira"])
    expect(await isJossPrivate()).toBe(true)
  })
})
