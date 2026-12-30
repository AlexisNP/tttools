import { describe, expect, it } from "vitest"
import type { MapRelationship } from "@@/models/RelationshipMaps"
import { groupRelationships, itemKey, placeNew } from "~/utils/character/relationshipMap"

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

  it("goes from the character to the category", () => {
    expect(groupRelationships([onPage(MIRA, category(REBELS), "sympathisante")])).toMatchObject([
      { start: "character-2", end: "category-1", isMutual: false }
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
