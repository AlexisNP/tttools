import { describe, expect, it } from "vitest"
import type { MapItem, MapRelationship } from "@@/models/RelationshipMaps"
import type { RelationshipTarget } from "@@/models/Relationships"
import {
  groupRelationships,
  itemKey,
  listRelationships,
  placeNew,
  relationshipsOf,
  replaceRelationships,
  toMapRelationship,
  toSourceAndTarget
} from "~/utils/character/relationshipMap"

const ILSE = 1
const MIRA = 2
const REBELS = 1

let nextId = 0
const onPage = (
  sourceId: number,
  target: MapRelationship["target"],
  name: string,
  hidden = false
): MapRelationship => ({ id: ++nextId, name, hidden, sourceId, target })
const character = (id: number) => ({ type: "character" as const, id })
const category = (id: number) => ({ type: "category" as const, id })
const event = (id: number) => ({ type: "event" as const, id })

describe("itemKey", () => {
  it("tells a character from a category with the same id", () => {
    expect(itemKey(character(12))).toBe("character-12")
    expect(itemKey(category(12))).toBe("category-12")
  })
})

describe("groupRelationships", () => {
  it("starts from the person the name describes: Ilse is Mira's big sister", () => {
    const relationship = onPage(MIRA, character(ILSE), "grande sœur")
    expect(groupRelationships([relationship])).toEqual([
      {
        start: "character-1",
        end: "character-2",
        names: [{ id: relationship.id, name: "grande sœur", hidden: false }],
        isHidden: false,
        isMutual: false
      }
    ])
  })

  it("goes from the character to the category or the event", () => {
    expect(groupRelationships([onPage(MIRA, category(REBELS), "sympathisante")])).toMatchObject([
      { start: "character-2", end: "category-1", isMutual: false }
    ])
    expect(groupRelationships([onPage(MIRA, event(ILSE), "blessée")])).toMatchObject([
      { start: "character-2", end: "event-1", isMutual: false }
    ])
  })

  it("makes one arrow per direction, and says when there are two", () => {
    const arrows = groupRelationships([
      onPage(MIRA, character(ILSE), "grande sœur"),
      onPage(ILSE, character(MIRA), "petite sœur"),
      onPage(MIRA, character(ILSE), "rivale"),
      onPage(ILSE, category(REBELS), "sympathisante")
    ])
    expect(
      arrows.map(({ start, end, names, isMutual }) => [
        start,
        end,
        names.map(({ name }) => name).join(", "),
        isMutual
      ])
    ).toEqual([
      ["character-1", "character-2", "grande sœur, rivale", true],
      ["character-2", "character-1", "petite sœur", true],
      ["character-1", "category-1", "sympathisante", false]
    ])
  })

  it("is hidden only when all its names are", () => {
    const isHidden = (...hidden: boolean[]) =>
      groupRelationships(hidden.map((each) => onPage(MIRA, character(ILSE), "x", each)))[0]!
        .isHidden
    expect(isHidden(true)).toBe(true)
    expect(isHidden(true, true)).toBe(true)
    expect(isHidden(true, false)).toBe(false)
    expect(isHidden(false, true)).toBe(false)
  })

  it("has nothing to draw without relationships", () => {
    expect(groupRelationships([])).toEqual([])
  })
})

describe("placeNew", () => {
  it("fills rows from the corner of an empty map", () => {
    const places = placeNew([], 7)
    expect(places[0]).toEqual({ x: 0, y: 0 })
    expect(new Set(places.map(({ y }) => y)).size).toBe(2)
    expect(new Set(places.map(({ x, y }) => `${x} ${y}`)).size).toBe(7)
  })

  it("goes below what is already there, from its left side", () => {
    const places = placeNew(
      [
        { x: -300, y: 40 },
        { x: 500, y: 900 }
      ],
      6
    )
    expect(places[0]!.x).toBe(-300)
    for (const { y } of places) expect(y).toBeGreaterThan(1000)
  })

  it("places nothing when nothing is new", () => {
    expect(placeNew([], 0)).toEqual([])
  })
})

describe("toSourceAndTarget", () => {
  const target = (type: RelationshipTarget["type"], id: number): RelationshipTarget => ({
    type,
    id,
    name: `${type} ${id}`,
    isPrivate: false
  })
  const [ilse, mira, rebels] = [
    target("character", ILSE),
    target("character", MIRA),
    target("category", REBELS)
  ]

  it("saves an arrow on the page of the character it points at", () => {
    expect(toSourceAndTarget({ start: ilse, end: mira })).toEqual({ source: mira, target: ilse })
  })

  it("saves an arrow towards a category or an event on the character's page", () => {
    const siege = target("event", ILSE)
    expect(toSourceAndTarget({ start: ilse, end: siege })).toEqual({ source: ilse, target: siege })
    expect(toSourceAndTarget({ start: ilse, end: rebels })).toEqual({
      source: ilse,
      target: rebels
    })
  })

  it("draws again the arrow it was made from", () => {
    for (const link of [
      { start: ilse, end: mira },
      { start: ilse, end: rebels }
    ]) {
      const { source, target: chosen } = toSourceAndTarget(link)
      const saved = toMapRelationship(source.id, {
        id: 1,
        name: "x",
        hidden: false,
        target: chosen
      })
      expect(groupRelationships([saved])).toMatchObject([
        { start: itemKey(link.start), end: itemKey(link.end) }
      ])
    }
  })
})

describe("the relationships of one character on a map", () => {
  const items: MapItem[] = [
    { target: { ...character(ILSE), name: "Ilse", isPrivate: false }, x: 0, y: 0 },
    { target: { ...category(REBELS), name: "rebels", isPrivate: true }, x: 0, y: 0 }
  ]
  const sister = { ...onPage(MIRA, character(ILSE), "sister"), id: 3 }
  const supporter = { ...onPage(MIRA, category(REBELS), "supporter", true), id: 5 }
  const other = { ...onPage(ILSE, character(MIRA), "sister"), id: 4 }
  const away = { ...onPage(MIRA, character(99), "rival"), id: 6 }
  const all = [sister, other, supporter, away]

  it("keeps its own, towards what is on the map, with the whole target", () => {
    expect(relationshipsOf(MIRA, items, all)).toEqual([
      { id: 3, name: "sister", hidden: false, target: items[0]!.target },
      { id: 5, name: "supporter", hidden: true, target: items[1]!.target }
    ])
  })

  it("replaces those shown and leaves the others, in order", () => {
    const shown = relationshipsOf(MIRA, items, all)
    const renamed = { ...supporter, name: "treasurer" }
    const added = { ...onPage(MIRA, character(ILSE), "friend"), id: 9 }
    expect(replaceRelationships(all, shown, [added, renamed])).toEqual([
      other,
      renamed,
      away,
      added
    ])
  })
})

describe("listRelationships", () => {
  const person = (id: number, name: string): MapItem => ({
    target: { ...character(id), name, isPrivate: false },
    x: 0,
    y: 0
  })
  const items: MapItem[] = [
    { target: { ...category(REBELS), name: "rebels", isPrivate: false }, x: 0, y: 0 },
    person(5, "Tobin"),
    person(MIRA, "Mira"),
    person(ILSE, "Ilse")
  ]
  const read = (relationships: MapRelationship[]) =>
    listRelationships(items, relationships).map(({ target, links }) => [
      target.name,
      ...links.map(
        (link) => `${link.target.name}: ${link.names.map(({ name }) => name).join(", ")}`
      )
    ])

  it("says who counts for each one, by name, then who has nobody", () => {
    expect(
      read([
        onPage(MIRA, character(5), "aunt"),
        onPage(MIRA, character(ILSE), "big sister"),
        onPage(MIRA, character(5), "teacher"),
        onPage(ILSE, category(REBELS), "supporter")
      ])
    ).toEqual([
      ["Ilse", "rebels: supporter"],
      ["Mira", "Tobin: aunt, teacher", "Ilse: big sister"],
      ["Tobin"],
      ["rebels"]
    ])
  })

  it("leaves out what is not on the map, like the drawing", () => {
    expect(read([onPage(MIRA, character(99), "rival"), onPage(99, character(MIRA), "x")])).toEqual([
      ["Ilse"],
      ["Mira"],
      ["Tobin"],
      ["rebels"]
    ])
  })
})
