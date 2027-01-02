import { describe, expect, it } from "vitest"
import {
  RELATIONSHIP_NAME_MAX,
  relationshipPatchSchema,
  relationshipSchema
} from "@@/models/Relationships"

const relationship = { target: { type: "character", id: 12 }, name: "sœur", hidden: false }

describe("relationshipSchema", () => {
  const accepts = (change: object) =>
    relationshipSchema.safeParse({ ...relationship, ...change }).success

  it("accepts a relationship towards a character, a category or an event", () => {
    expect(relationshipSchema.parse(relationship)).toEqual(relationship)
    expect(accepts({ target: { type: "category", id: 3 } })).toBe(true)
    expect(accepts({ target: { type: "event", id: 3 } })).toBe(true)
  })

  it("trims the name, and needs one that is not blank or too long", () => {
    expect(relationshipSchema.parse({ ...relationship, name: " sœur " }).name).toBe("sœur")
    expect(accepts({ name: "x".repeat(RELATIONSHIP_NAME_MAX) })).toBe(true)
    expect(accepts({ name: "x".repeat(RELATIONSHIP_NAME_MAX + 1) })).toBe(false)
    expect(accepts({ name: "  " })).toBe(false)
  })

  it("refuses a target that is not one", () => {
    expect(accepts({ target: { type: "world", id: 12 } })).toBe(false)
    expect(accepts({ target: { type: "character", id: 0 } })).toBe(false)
    expect(accepts({ target: null })).toBe(false)
  })

  it("takes one of the app's colours, or none", () => {
    for (const color of ["red", null, undefined]) expect(accepts({ color }), `${color}`).toBe(true)
    for (const color of ["plaid", "", 3]) expect(accepts({ color }), `${color}`).toBe(false)
  })

  it("needs every other field", () => {
    for (const field of ["target", "name", "hidden"]) {
      expect(accepts({ [field]: undefined }), field).toBe(false)
    }
  })
})

describe("relationshipPatchSchema", () => {
  it("accepts one field, and refuses none", () => {
    expect(relationshipPatchSchema.parse({ hidden: true })).toEqual({ hidden: true })
    expect(relationshipPatchSchema.safeParse({}).success).toBe(false)
    expect(relationshipPatchSchema.safeParse({ name: "" }).success).toBe(false)
  })

  it("clears the colour only when asked to", () => {
    expect(relationshipPatchSchema.parse({ name: "rivale" })).toEqual({ name: "rivale" })
    expect(Object.keys(relationshipPatchSchema.parse({ name: "rivale" }))).toEqual(["name"])
    expect(relationshipPatchSchema.parse({ color: null })).toEqual({ color: null })
    expect(relationshipPatchSchema.safeParse({ color: "plaid" }).success).toBe(false)
  })
})
