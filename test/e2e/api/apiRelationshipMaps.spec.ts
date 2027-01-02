import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { setup } from "@nuxt/test-utils/e2e"
import type { MapItem, RelationshipMap } from "@@/models/RelationshipMaps"
import { call } from "../helpers/api"
import {
  admin,
  createCalendar,
  createCharacter,
  createCharacterCategory,
  createEvent,
  createRelationship,
  createRelationshipMap,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

const UNKNOWN = 999_999_999

describe("relationship maps in the API", async () => {
  await setup({ host: inject("e2eHost") })

  let gm: TestUser
  let other: TestUser
  let world: { id: number; name: string }
  let ilse: { id: number; short_id: string }
  let mira: { id: number; short_id: string }
  let rebels: { id: number }

  const at = (type: "character" | "category" | "event", id: number, x = 0, y = 0) => ({
    target: { type, id },
    x,
    y
  })
  const create = (user: TestUser | null, body: object = {}) =>
    call(user, "POST", "/api/maps/create", {
      name: "The crew",
      hidden: true,
      worldId: world.id,
      ...body
    })
  const change = (user: TestUser | null, id: number, body: unknown) =>
    call(user, "PATCH", `/api/maps/${id}`, body)
  const place = (user: TestUser | null, id: number, items: unknown[]) =>
    call(user, "PUT", `/api/maps/${id}/items`, { items })
  const remove = (user: TestUser | null, id: number) => call(user, "DELETE", `/api/maps/${id}`)
  const read = async (user: TestUser | null, query: string) => {
    const { status, body } = await call(user, "GET", `/api/maps/query?${query}`)
    expect(status, query).toBe(200)
    return body.data
  }
  const places = async (id: number) =>
    ((await read(gm, `id=${id}`)) as RelationshipMap).items!.map(({ target, x, y }: MapItem) => [
      target.name,
      x,
      y
    ])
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

  it("is created, renamed, made public, filled twice, and deleted", async () => {
    const created = await create(gm, { name: " The crew " })
    expect(created.status).toBe(200)
    expect(created.body).toEqual({
      id: expect.any(Number),
      shortId: expect.any(String),
      name: "The crew",
      hidden: true
    })
    const { id, shortId } = created.body
    expect(await read(gm, `id=${id}`)).toEqual({
      ...created.body,
      world: expect.objectContaining({ id: world.id, name: world.name, gmId: gm.id }),
      items: [],
      relationships: []
    })
    expect(await read(gm, `shortId=${shortId}`)).toBeNull()

    const renamed = await change(gm, id, { name: "The whole crew", hidden: false })
    expect(renamed.body).toEqual({ ...created.body, name: "The whole crew", hidden: false })

    const first = [at("character", ilse.id, 10.5, -20), at("category", rebels.id, 300, 40)]
    expect((await place(gm, id, first)).status).toBe(204)
    expect(await places(id)).toEqual([
      ["Ilse", 10.5, -20],
      ["Rebels", 300, 40]
    ])
    const second = [at("character", mira.id, 1, 2), at("character", ilse.id, 3, 4)]
    expect((await place(gm, id, second)).status).toBe(204)
    expect(await places(id)).toEqual([
      ["Mira", 1, 2],
      ["Ilse", 3, 4]
    ])

    const shown = await read(null, `shortId=${shortId}`)
    expect(shown.items[0].target).toEqual({
      type: "character",
      id: mira.id,
      shortId: mira.short_id,
      name: "Mira",
      portraitPath: null,
      isPrivate: false
    })
    expect(await read(gm, `shortId=${shortId}`)).toEqual(shown)

    expect((await remove(gm, id)).status).toBe(204)
    expect(await read(gm, `id=${id}`)).toBeNull()
  })

  it("holds the relationships between its items only, with those who own them", async () => {
    const [joss, away] = await Promise.all([
      createCharacter(world.id, "Joss"),
      createCharacter(world.id, "Away")
    ])
    const sister = await createRelationship(joss.id, { characterId: mira.id }, "sister", {
      color: "sky"
    })
    const spy = await createRelationship(mira.id, { characterId: joss.id }, "spy", {
      hidden: true,
      color: "red"
    })
    const member = await createRelationship(joss.id, { categoryId: rebels.id }, "supporter")
    await createRelationship(joss.id, { characterId: away.id }, "friend")
    await createRelationship(away.id, { characterId: joss.id }, "friend")
    const map = await createRelationshipMap(world.id, "Three", [
      { characterId: joss.id },
      { characterId: mira.id },
      { categoryId: rebels.id }
    ])

    const relationship = (
      { id }: { id: number },
      name: string,
      sourceId: number,
      target: object,
      color: string | null = null,
      hidden = false
    ) => ({ id, name, hidden, color, sourceId, target })
    const all = [
      relationship(sister, "sister", joss.id, { type: "character", id: mira.id }, "sky"),
      relationship(spy, "spy", mira.id, { type: "character", id: joss.id }, "red", true),
      relationship(member, "supporter", joss.id, { type: "category", id: rebels.id })
    ]
    expect((await read(gm, `id=${map.id}`)).relationships).toEqual(all)
    expect((await read(null, `id=${map.id}`)).relationships).toEqual([all[0], all[2]])
    expect((await read(gm, `shortId=${map.short_id}`)).relationships).toEqual([all[0], all[2]])
  })

  it("holds events, with the relationships towards them", async () => {
    const calendar = await createCalendar(world.id)
    const [siege, feast] = await Promise.all([
      createEvent(calendar.id, "Siege"),
      createEvent(calendar.id, "Feast")
    ])
    const wounded = await createRelationship(ilse.id, { eventId: siege.id }, "wounded")
    await createRelationship(ilse.id, { eventId: feast.id }, "cook")
    const map = await createRelationshipMap(world.id, "Events")

    const items = [at("event", siege.id, 5, 6), at("character", ilse.id)]
    expect((await place(gm, map.id, items)).status).toBe(204)
    const shown: RelationshipMap = await read(gm, `id=${map.id}`)
    expect(shown.items!.map(({ target, x, y }) => [target.type, target.name, x, y])).toEqual([
      ["event", "Siege", 5, 6],
      ["character", "Ilse", 0, 0]
    ])
    expect(shown.items![0]!.target.event).toMatchObject({
      writtenDate: "10 Secundo 5",
      calendar: { id: calendar.id }
    })
    expect(shown.relationships).toEqual([
      {
        id: wounded.id,
        name: "wounded",
        hidden: false,
        color: null,
        sourceId: ilse.id,
        target: { type: "event", id: siege.id }
      }
    ])
    expect(await read(null, `shortId=${map.short_id}`)).toMatchObject({
      items: shown.items,
      relationships: shown.relationships
    })

    await admin.from("calendar_events").delete().eq("id", siege.id)
    expect(await read(gm, `id=${map.id}`)).toMatchObject({
      items: [{ target: { name: "Ilse" } }],
      relationships: []
    })
  })

  it("lists a world's maps by name, with the number of items", async () => {
    const own = await createWorld(gm)
    const someone = await createCharacter(own.id, "Someone")
    await createRelationshipMap(own.id, "Part 10")
    await createRelationshipMap(own.id, "Part 2", [{ characterId: someone.id }])
    await createRelationshipMap(own.id, "équipage", [], { hidden: true })
    const names = async (user: TestUser | null) =>
      (await read(user, `worldId=${own.id}`)).map(({ name, hidden, itemNb }: RelationshipMap) => [
        name,
        hidden,
        itemNb
      ])
    expect(await names(gm)).toEqual([
      ["équipage", true, 0],
      ["Part 2", false, 1],
      ["Part 10", false, 0]
    ])
    expect(await names(other)).toEqual([
      ["Part 2", false, 1],
      ["Part 10", false, 0]
    ])

    const { body } = await call(gm, "GET", `/api/characters/query?id=${someone.id}`)
    expect(body.data.maps).toEqual([
      { id: expect.any(Number), shortId: expect.any(String), name: "Part 2", hidden: false }
    ])
  })

  it("refuses a map that is not valid", async () => {
    const map = await createRelationshipMap(world.id, "Stays", [{ characterId: ilse.id }])
    for (const body of [{ name: " " }, { name: "x".repeat(81) }, { hidden: null }]) {
      expect((await create(gm, body)).status).toBe(401)
      expect((await change(gm, map.id, { name: "Fine", hidden: false, ...body })).status).toBe(401)
    }
    expect((await create(gm, { worldId: undefined })).status).toBe(401)
    expect((await call(gm, "GET", "/api/maps/query")).status).toBe(400)

    const many = Array.from({ length: 201 }, (_, index) => at("character", index + 1))
    for (const items of [
      many,
      [at("character", mira.id), at("character", mira.id, 50)],
      [at("character", mira.id, 100_001)]
    ]) {
      expect((await place(gm, map.id, items)).status).toBe(401)
    }
    expect(errors(await place(gm, UNKNOWN, []))).toEqual([["id", "map_not_found"]])
    expect(await places(map.id)).toEqual([["Ilse", 0, 0]])
  })

  it("skips what was deleted or is of another world", async () => {
    const elsewhere = await createWorld(gm)
    const [stranger, strangers, map] = await Promise.all([
      createCharacter(elsewhere.id, "Stranger"),
      createCharacterCategory(elsewhere.id, "Strangers"),
      createRelationshipMap(world.id, "Skips")
    ])
    const strange = await createEvent((await createCalendar(elsewhere.id)).id, "Strange")
    const items = [
      at("character", stranger.id),
      at("event", strange.id),
      at("event", UNKNOWN),
      at("character", mira.id, 5, 6),
      at("category", strangers.id),
      at("character", UNKNOWN)
    ]
    expect((await place(gm, map.id, items)).status).toBe(204)
    expect(await places(map.id)).toEqual([["Mira", 5, 6]])
  })

  it("stops at 50 in a world", async () => {
    const full = await createWorld(gm)
    const { error } = await admin
      .from("relationship_maps")
      .insert(Array.from({ length: 50 }, (_, index) => ({ world_id: full.id, name: `${index}` })))
    expect(error).toBeNull()
    const res = await create(gm, { worldId: full.id })
    expect(res.status).toBe(401)
    expect(res.body.data.errors).toEqual([
      { path: [], code: "too_many_rows", message: "Un monde a 50 cartes au plus." }
    ])
  })

  it("keeps other people out", async () => {
    const map = await createRelationshipMap(world.id, "Kept", [{ characterId: ilse.id }])
    const body = { name: "Stolen", hidden: false }

    expect((await create(null)).status).toBe(403)
    expect((await change(null, map.id, body)).status).toBe(403)
    expect((await place(null, map.id, [])).status).toBe(403)
    expect((await create(other)).status).toBe(500)
    expect((await change(other, map.id, body)).status).toBe(500)
    expect(errors(await place(other, map.id, []))).toEqual([["id", "map_not_found"]])
    for (const user of [null, other]) await remove(user, map.id)

    expect(await read(gm, `id=${map.id}`)).toMatchObject({ name: "Kept" })
    expect(await places(map.id)).toEqual([["Ilse", 0, 0]])
    const maps: RelationshipMap[] = await read(gm, `worldId=${world.id}`)
    expect(maps.map(({ name }) => name)).not.toContain("The crew")
  })

  it("tells nobody but the GM what is private on a public map, nor about a private map", async () => {
    const own = await createWorld(gm)
    const [crew, forgers] = await Promise.all([
      createCharacterCategory(own.id, "Crew"),
      createCharacterCategory(own.id, "Secret forgers", { hidden: true })
    ])
    const [source, friend, grey, joss] = await Promise.all([
      createCharacter(own.id, "Source"),
      createCharacter(own.id, "Friend", { categoryIds: [crew.id] }),
      createCharacter(own.id, "Secret Grey", { hidden: true }),
      createCharacter(own.id, "Secret Joss", { categoryIds: [forgers.id] })
    ])
    await createRelationship(source.id, { characterId: friend.id }, "friend")
    await createRelationship(source.id, { characterId: friend.id }, "Secret spy", { hidden: true })
    await createRelationship(source.id, { characterId: grey.id }, "Secret mentor")
    await createRelationship(source.id, { characterId: joss.id }, "Secret supplier")
    await createRelationship(source.id, { categoryId: forgers.id }, "Secret treasurer")
    await createRelationship(source.id, { categoryId: crew.id }, "captain")
    await createRelationship(grey.id, { characterId: source.id }, "Secret pupil")
    await createRelationship(joss.id, { categoryId: crew.id }, "Secret member")

    const [tides, unseenTides] = await Promise.all([
      createCalendar(own.id),
      createCalendar(own.id, "draft", { name: "Secret tides" })
    ])
    const [wreck, ambush, landing] = await Promise.all([
      createEvent(tides.id, "Wreck"),
      createEvent(tides.id, "Secret ambush", undefined, { hidden: true }),
      createEvent(unseenTides.id, "Secret landing")
    ])
    await createRelationship(source.id, { eventId: wreck.id }, "survivor")
    await createRelationship(source.id, { eventId: ambush.id }, "Secret scout")
    await createRelationship(joss.id, { eventId: wreck.id }, "Secret saboteur")

    const everything = [
      ...[source, friend, grey, joss].map(({ id }) => ({ characterId: id })),
      ...[crew, forgers].map(({ id }) => ({ categoryId: id })),
      ...[wreck, ambush, landing].map(({ id }) => ({ eventId: id }))
    ]
    const open = await createRelationshipMap(own.id, "Open", everything)
    const secret = await createRelationshipMap(own.id, "Secret plan", everything, { hidden: true })
    const draft = await createWorld(gm, "draft")
    const unseen = await createRelationshipMap(draft.id, "Secret draft")

    const opened = [`/api/maps/query?shortId=${open.short_id}`, `/api/maps/query?id=${open.id}`]
    const closed = [secret, unseen].flatMap(({ id, short_id }) => [
      `/api/maps/query?shortId=${short_id}`,
      `/api/maps/query?id=${id}`
    ])
    const lists = [
      `/api/maps/query?worldId=${own.id}`,
      `/api/maps/query?worldId=${draft.id}`,
      `/api/characters/query?shortId=${source.short_id}`,
      `/api/characters/query?id=${source.id}`,
      `/api/users/${gm.id}`
    ]
    const routes = [...opened, ...closed, ...lists]
    for (const user of [null, other]) {
      const answers = await Promise.all(routes.map((route) => call(user, "GET", route)))
      for (const [index, { status, body }] of answers.entries()) {
        expect(status, routes[index]).toBe(200)
        const text = JSON.stringify(body)
        expect(text, routes[index]).not.toContain("Secret")
        for (const { short_id } of [grey, joss, secret, unseen]) {
          expect(text, routes[index]).not.toContain(short_id)
        }
      }
      for (const { body } of answers.slice(0, opened.length)) {
        const { items, relationships } = body.data as RelationshipMap
        expect(items!.map(({ target }) => target.name)).toEqual([
          "Source",
          "Friend",
          "Crew",
          "Wreck"
        ])
        expect(relationships!.map(({ name }) => name)).toEqual(["friend", "captain", "survivor"])
      }
      for (const { body } of answers.slice(opened.length, opened.length + closed.length)) {
        expect(body.data).toBeNull()
      }
      const [listed, listedDraft, page] = answers.slice(opened.length + closed.length)
      expect(listed!.body.data).toMatchObject([{ name: "Open", itemNb: 4 }])
      expect(listedDraft!.body.data).toEqual([])
      expect(page!.body.data.maps).toEqual([
        { id: open.id, shortId: open.short_id, name: "Open", hidden: false }
      ])
    }

    const mine: RelationshipMap = await read(gm, `id=${secret.id}`)
    expect(mine.items!.map(({ target }) => [target.name, target.isPrivate])).toEqual([
      ["Source", false],
      ["Friend", false],
      ["Secret Grey", true],
      ["Secret Joss", true],
      ["Crew", false],
      ["Secret forgers", true],
      ["Wreck", false],
      ["Secret ambush", true],
      ["Secret landing", true]
    ])
    expect(mine.relationships).toHaveLength(11)
    expect((await read(gm, `shortId=${open.short_id}`)).items).toHaveLength(4)
    const { body } = await call(gm, "GET", `/api/characters/query?id=${source.id}`)
    expect(body.data.maps.map(({ name, hidden }: RelationshipMap) => [name, hidden])).toEqual([
      ["Open", false],
      ["Secret plan", true]
    ])
  })
})
