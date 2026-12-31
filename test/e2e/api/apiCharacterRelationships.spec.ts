import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { setup } from "@nuxt/test-utils/e2e"
import type { Relationship } from "@@/models/Relationships"
import { call } from "../helpers/api"
import {
  admin,
  createCalendar,
  createCharacter,
  createCharacterCategory,
  createRelationship,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

const UNKNOWN = 999_999_999

describe("relationships of characters in the API", async () => {
  await setup({ host: inject("e2eHost") })

  let gm: TestUser
  let other: TestUser
  let world: { id: number }
  let ilse: { id: number; short_id: string }
  let mira: { id: number; short_id: string }
  let rebels: { id: number }

  const towards = (type: "character" | "category", id: number, extra: object = {}) => ({
    target: { type, id },
    name: "sister",
    hidden: false,
    ...extra
  })
  const add = (user: TestUser | null, characterId: number, body: unknown) =>
    call(user, "POST", `/api/characters/${characterId}/relationships`, body)
  const change = (user: TestUser | null, id: number, body: unknown) =>
    call(user, "PATCH", `/api/characters/relationships/${id}`, body)
  const remove = (user: TestUser | null, id: number) =>
    call(user, "DELETE", `/api/characters/relationships/${id}`)
  const read = async (user: TestUser | null, query: string): Promise<Relationship[] | undefined> =>
    (await call(user, "GET", `/api/characters/query?${query}`)).body.data?.relationships
  const errors = (res: { body: { data: { errors: { path: unknown[]; code: string }[] } } }) =>
    res.body.data.errors.map(({ path, code }) => [path.join("."), code])

  beforeAll(async () => {
    ;[gm, other] = await Promise.all([createUser("Alma"), createUser("Other")])
    world = await createWorld(gm)
    ;[ilse, mira, rebels] = await Promise.all([
      createCharacter(world.id, "Ilse"),
      createCharacter(world.id, "Mira"),
      createCharacterCategory(world.id, "Rebels")
    ])
  })

  afterAll(() => Promise.all([gm, other].map(deleteUser)))

  it("adds them in turn, edits and deletes them, on one side only", async () => {
    const toMira = {
      type: "character",
      id: mira.id,
      shortId: mira.short_id,
      name: "Mira",
      portraitPath: null,
      isPrivate: false
    }
    const toRebels = {
      type: "category",
      id: rebels.id,
      name: "Rebels",
      color: expect.any(String),
      isPrivate: false
    }
    const first = await add(gm, ilse.id, towards("character", mira.id, { name: " sister " }))
    expect(first.status).toBe(200)
    expect(first.body).toEqual({
      id: expect.any(Number),
      name: "sister",
      hidden: false,
      target: toMira
    })
    const second = await add(gm, ilse.id, towards("character", mira.id, { name: "rival" }))
    const third = await add(gm, ilse.id, towards("category", rebels.id, { name: "supporter" }))
    expect(third.body.target).toEqual(toRebels)

    const saved = [first.body, second.body, third.body]
    expect(await read(gm, `id=${ilse.id}`)).toEqual(saved)
    expect(await read(null, `shortId=${ilse.short_id}`)).toEqual(saved)
    expect(await read(gm, `id=${mira.id}`)).toEqual([])

    expect((await change(gm, second.body.id, { name: "best friend" })).body).toEqual({
      ...second.body,
      name: "best friend"
    })
    expect((await change(gm, second.body.id, { hidden: true })).body).toEqual({
      ...second.body,
      name: "best friend",
      hidden: true
    })
    const target = { type: "category", id: rebels.id }
    expect((await change(gm, first.body.id, { target })).body).toEqual({
      ...first.body,
      target: toRebels
    })
    const back = { type: "character", id: mira.id }
    expect((await change(gm, first.body.id, { target: back })).body).toEqual(first.body)

    expect((await remove(gm, first.body.id)).status).toBe(204)
    expect((await read(gm, `id=${ilse.id}`))?.map(({ name }) => name)).toEqual([
      "best friend",
      "supporter"
    ])
  })

  it("refuses a relationship that is not valid", async () => {
    const { id } = await createCharacter(world.id, "Joss")
    const stored = await createRelationship(id, { characterId: mira.id }, "friend")
    const elsewhere = await createWorld(gm)
    const stranger = await createCharacter(elsewhere.id, "Stranger")
    const strangers = await createCharacterCategory(elsewhere.id, "Strangers")

    for (const extra of [{ name: " " }, { name: "x".repeat(81) }, { hidden: null }]) {
      const body = towards("character", mira.id, extra)
      expect((await add(gm, id, body)).status).toBe(401)
      expect((await change(gm, stored.id, body)).status).toBe(401)
    }
    expect((await change(gm, stored.id, {})).status).toBe(401)
    expect((await add(gm, 0, towards("character", mira.id))).status).toBe(401)

    for (const body of [
      towards("character", id),
      towards("character", stranger.id),
      towards("category", strangers.id),
      towards("character", UNKNOWN)
    ]) {
      expect(errors(await add(gm, id, body))).toEqual([["target", "unknown_target"]])
      expect(errors(await change(gm, stored.id, body))).toEqual([["target", "unknown_target"]])
    }
    expect(await read(gm, `id=${id}`)).toMatchObject([{ name: "friend", target: { id: mira.id } }])
  })

  it("stops at 50", async () => {
    const { id } = await createCharacter(world.id, "Popular")
    const { error } = await admin.from("character_relationships").insert(
      Array.from({ length: 50 }, () => ({
        character_id: id,
        target_character_id: mira.id,
        name: "friend"
      }))
    )
    expect(error).toBeNull()
    const res = await add(gm, id, towards("character", mira.id))
    expect(res.status).toBe(401)
    expect(res.body.data.errors).toEqual([
      { path: [], code: "too_many_rows", message: "Un personnage a 50 relations au plus." }
    ])
  })

  it("keeps other people out", async () => {
    const { id } = await createCharacter(world.id, "Tobin")
    const stored = await createRelationship(id, { characterId: mira.id }, "aunt")
    const body = towards("character", ilse.id)

    expect((await add(null, id, body)).status).toBe(403)
    expect((await change(null, stored.id, body)).status).toBe(403)
    expect(errors(await add(other, id, body))).toEqual([["target", "unknown_target"]])
    expect((await change(other, stored.id, body)).status).toBe(500)
    for (const user of [null, other]) await remove(user, stored.id)
    expect(await read(gm, `id=${id}`)).toMatchObject([{ name: "aunt", target: { id: mira.id } }])
  })

  it("tells nobody but the GM about hidden relationships and private targets", async () => {
    const own = await createWorld(gm)
    const calendar = await createCalendar(own.id)
    const [open, secretCategory] = await Promise.all([
      createCharacterCategory(own.id, "Crew"),
      createCharacterCategory(own.id, "Secret forgers", { hidden: true })
    ])
    const dates = { calendar_id: calendar.id, birth: { day: 3, month: 1, year: 1180 } }
    const [source, friend, hiddenOne, forger] = await Promise.all([
      createCharacter(own.id, "Source", dates),
      createCharacter(own.id, "Friend", { categoryIds: [open.id] }),
      createCharacter(own.id, "Secret Grey", { hidden: true }),
      createCharacter(own.id, "Secret Joss", { categoryIds: [secretCategory.id] })
    ])
    await createRelationship(source.id, { characterId: friend.id }, "friend")
    await createRelationship(source.id, { characterId: friend.id }, "Secret spy", { hidden: true })
    await createRelationship(source.id, { characterId: hiddenOne.id }, "Secret mentor")
    await createRelationship(source.id, { characterId: forger.id }, "Secret supplier")
    await createRelationship(source.id, { categoryId: secretCategory.id }, "Secret treasurer")
    await createRelationship(source.id, { categoryId: open.id }, "captain")
    await createRelationship(hiddenOne.id, { characterId: source.id }, "Secret pupil")

    const pages = [
      `/api/characters/query?id=${source.id}`,
      `/api/characters/query?shortId=${source.short_id}`
    ]
    const routes = [
      ...pages,
      `/api/characters/query?id=${hiddenOne.id}`,
      `/api/characters/query?worldId=${own.id}`,
      `/api/characters/query?worldId=${own.id}&latest=5`,
      `/api/calendars/query?full=true&id=${calendar.id}`,
      `/api/users/${gm.id}`
    ]
    for (const user of [null, other]) {
      const answers = await Promise.all(routes.map((route) => call(user, "GET", route)))
      for (const [index, { status, body }] of answers.entries()) {
        expect(status, routes[index]).toBe(200)
        const text = JSON.stringify(body)
        expect(text, routes[index]).not.toContain("Secret")
        expect(text, routes[index]).not.toContain(hiddenOne.short_id)
        expect(text, routes[index]).not.toContain(forger.short_id)
      }
      for (const { body } of answers.slice(0, pages.length)) {
        expect(body.data.relationships.map(({ name }: Relationship) => name)).toEqual([
          "friend",
          "captain"
        ])
      }
    }

    const mine = await read(gm, `id=${source.id}`)
    expect(mine?.map(({ name, hidden, target }) => [name, hidden, target.isPrivate])).toEqual([
      ["friend", false, false],
      ["Secret spy", true, false],
      ["Secret mentor", false, true],
      ["Secret supplier", false, true],
      ["Secret treasurer", false, true],
      ["captain", false, false]
    ])
    expect(await read(gm, `shortId=${source.short_id}`)).toHaveLength(2)
  })
})
