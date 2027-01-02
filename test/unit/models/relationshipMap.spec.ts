import { describe, expect, it } from "vitest"
import {
  MAP_ITEMS_MAX,
  MAP_NAME_MAX,
  MAP_REACH,
  mapItemsSchema,
  postRelationshipMapSchema,
  relationshipMapSchema
} from "@@/models/RelationshipMaps"

describe("relationshipMapSchema", () => {
  const accepts = (change: object) =>
    relationshipMapSchema.safeParse({ name: "The crew", hidden: true, ...change }).success

  it("trims the name, and needs one that is not blank or too long", () => {
    expect(relationshipMapSchema.parse({ name: " The crew ", hidden: true }).name).toBe("The crew")
    expect(accepts({ name: "x".repeat(MAP_NAME_MAX) })).toBe(true)
    expect(accepts({ name: "x".repeat(MAP_NAME_MAX + 1) })).toBe(false)
    expect(accepts({ name: "  " })).toBe(false)
  })

  it("needs every field, and a world to create one", () => {
    expect(accepts({ name: undefined })).toBe(false)
    expect(accepts({ hidden: undefined })).toBe(false)
    const map = { name: "The crew", hidden: false }
    expect(postRelationshipMapSchema.safeParse(map).success).toBe(false)
    expect(postRelationshipMapSchema.safeParse({ ...map, worldId: 0 }).success).toBe(false)
    expect(postRelationshipMapSchema.parse({ ...map, worldId: 7 })).toEqual({ ...map, worldId: 7 })
  })
})

describe("mapItemsSchema", () => {
  const item = (id: number, change: object = {}) => ({
    target: { type: "character", id },
    x: 0,
    y: 0,
    ...change
  })
  const accepts = (...items: object[]) => mapItemsSchema.safeParse({ items }).success

  it("accepts an empty map, and as many items as a map can hold", () => {
    const items = Array.from({ length: MAP_ITEMS_MAX + 1 }, (_, id) => item(id + 1))
    expect(accepts()).toBe(true)
    expect(accepts(...items.slice(1))).toBe(true)
    expect(accepts(...items)).toBe(false)
  })

  it("keeps the places within reach", () => {
    expect(accepts(item(1, { x: -MAP_REACH, y: MAP_REACH }))).toBe(true)
    expect(accepts(item(1, { x: 10.5 }))).toBe(true)
    for (const x of [MAP_REACH + 1, -MAP_REACH - 1, Infinity, NaN, "0", null]) {
      expect(accepts(item(1, { x })), String(x)).toBe(false)
      expect(accepts(item(1, { y: x })), String(x)).toBe(false)
    }
  })

  it("refuses the same target twice, but not targets of other kinds with the same id", () => {
    expect(accepts(item(1), item(1, { x: 50 }))).toBe(false)
    expect(accepts(item(1), item(1, { target: { type: "category", id: 1 } }))).toBe(true)
    expect(accepts(item(1), item(1, { target: { type: "event", id: 1 } }))).toBe(true)
  })

  it("refuses a target that is not one", () => {
    expect(accepts(item(0))).toBe(false)
    expect(accepts(item(1, { target: { type: "world", id: 1 } }))).toBe(false)
    expect(accepts({ x: 0, y: 0 })).toBe(false)
  })
})
