import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import * as apiErrors from "@@/server/utils/request/apiErrors"
import {
  relationshipWriteError,
  toSentRelationships,
  toStoredTarget,
  type StoredRelationship
} from "@@/server/utils/character/relationships"

const mira = {
  id: 12,
  shortId: "mira",
  name: "Mira",
  hidden: false,
  portraitPath: null,
  categoryLinks: [{ secret: false, category: { hidden: false } }]
}
const rebels = { id: 3, name: "Rebels", color: "red" as const, hidden: false }
const stored = (extra: Partial<StoredRelationship>): StoredRelationship => ({
  id: 1,
  name: "sister",
  hidden: false,
  character: null,
  category: null,
  ...extra
})

describe("toSentRelationships", () => {
  const target = (extra: Partial<StoredRelationship>) =>
    toSentRelationships([stored(extra)])[0]?.target

  it("sends the target, without how it is private", () => {
    expect(toSentRelationships([stored({ character: mira })])).toEqual([
      {
        id: 1,
        name: "sister",
        hidden: false,
        target: {
          type: "character",
          id: 12,
          shortId: "mira",
          name: "Mira",
          portraitPath: null,
          isPrivate: false
        }
      }
    ])
    expect(target({ category: rebels })).toEqual({
      type: "category",
      id: 3,
      name: "Rebels",
      color: "red",
      isPrivate: false
    })
  })

  it("says a target is private by itself or by its category", () => {
    expect(target({ character: { ...mira, hidden: true } })?.isPrivate).toBe(true)
    const inCategory = (category: { hidden: boolean } | null, secret = false) =>
      target({ character: { ...mira, categoryLinks: [{ secret, category }] } })
    expect(inCategory({ hidden: true })?.isPrivate).toBe(true)
    expect(inCategory({ hidden: true }, true)?.isPrivate).toBe(false)
    expect(inCategory(null)?.isPrivate).toBe(false)
    expect(target({ category: { ...rebels, hidden: true } })?.isPrivate).toBe(true)
  })

  it("leaves out a relationship whose target cannot be read", () => {
    expect(toSentRelationships([stored({})])).toEqual([])
  })
})

describe("toStoredTarget", () => {
  it("fills one column and empties the other", () => {
    expect(toStoredTarget({ type: "character", id: 12 })).toEqual({
      target_character_id: 12,
      target_category_id: null
    })
    expect(toStoredTarget({ type: "category", id: 3 })).toEqual({
      target_character_id: null,
      target_category_id: 3
    })
  })
})

describe("relationshipWriteError", () => {
  beforeAll(() => {
    vi.stubGlobal("createError", (error: object) => error)
    for (const [name, helper] of Object.entries(apiErrors)) vi.stubGlobal(name, helper)
  })
  afterAll(() => vi.unstubAllGlobals())

  it.each([
    [{ code: "54000", message: "too_many_rows" }, [], "too_many_rows"],
    [{ code: "42501", message: "row-level security" }, ["target"], "unknown_target"],
    [{ code: "23514", message: "check constraint" }, ["target"], "unknown_target"]
  ])("explains %o", (error, path, code) => {
    expect(relationshipWriteError(error)).toMatchObject({
      statusCode: 401,
      data: { errors: [{ path, code }] }
    })
  })

  it("does not explain the others", () => {
    expect(relationshipWriteError({ code: "PGRST116", message: "no rows" })).toMatchObject({
      status: 500
    })
  })
})
