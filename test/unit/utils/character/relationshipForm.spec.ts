import { describe, expect, it } from "vitest"
import type { Category } from "@@/models/Category"
import type { Character } from "@@/models/Characters"
import {
  RELATIONSHIP_NAME_MAX,
  type Relationship,
  type RelationshipTarget
} from "@@/models/Relationships"
import {
  findTargets,
  isValidFormRelationship,
  sortTargets,
  targetKind,
  targetName,
  toFormRelationship,
  toRelationship,
  toRelationshipTargets
} from "~/utils/character/relationshipForm"

const ilse: RelationshipTarget = { type: "character", id: 5, name: "Ilse", isPrivate: false }
const rebels: RelationshipTarget = { type: "category", id: 5, name: "rebels", isPrivate: true }

const characters: Character[] = [
  { id: 1, shortId: "zo", name: "Zoé", hidden: false },
  { id: 2, shortId: "el", name: "élan", hidden: true, portraitPath: "a/b.webp" },
  {
    id: 3,
    shortId: "ab",
    name: "Abel",
    hidden: false,
    categories: [{ id: 9, name: "traitors", hidden: true }]
  }
]
const categories: Category[] = [
  { id: 8, name: "sailors", color: "blue", hidden: false },
  { id: 9, name: "Rebels", color: "red", hidden: true },
  { name: "not saved yet", hidden: false }
]

describe("a relationship's form", () => {
  it("starts empty, or from the relationship", () => {
    expect(toFormRelationship()).toEqual({ target: null, name: "", hidden: false })
    const sister = { id: 1, name: "sister", hidden: true, color: "red" as const, target: ilse }
    expect(toFormRelationship(sister)).toEqual({
      target: ilse,
      name: "sister",
      color: "red",
      hidden: true
    })
  })

  it("starts with the target already chosen, unless a relationship has its own", () => {
    expect(toFormRelationship(null, rebels).target).toBe(rebels)
    expect(
      toFormRelationship({ id: 1, name: "sister", hidden: true, target: ilse }, rebels).target
    ).toBe(ilse)
  })

  it("needs a target and a name that is not too long", () => {
    const valid = (target: RelationshipTarget | null, name: string) =>
      isValidFormRelationship({ target, name, hidden: false })
    expect(valid(ilse, "sister")).toBe(true)
    expect(valid(null, "sister")).toBe(false)
    expect(valid(ilse, "  ")).toBe(false)
    expect(valid(ilse, ` ${"a".repeat(RELATIONSHIP_NAME_MAX)} `)).toBe(true)
    expect(valid(ilse, "a".repeat(RELATIONSHIP_NAME_MAX + 1))).toBe(false)
  })

  it("sends the target's type and id, and a trimmed name", () => {
    expect(toRelationship({ target: rebels, name: " supporter ", hidden: true })).toEqual({
      target: { type: "category", id: 5 },
      name: "supporter",
      color: null,
      hidden: true
    })
  })

  it("sends the colour, or null to clear it", () => {
    const sent = (color: Relationship["color"]) =>
      toRelationship({
        ...toFormRelationship({ id: 1, name: "sister", hidden: false, color, target: ilse }),
        target: ilse
      }).color
    expect([sent("red"), sent(null), sent(undefined)]).toEqual(["red", null, null])
  })
})

describe("the targets of a relationship", () => {
  const targets = toRelationshipTargets(characters, categories, "fr")

  it("lists the characters, then the saved categories, by name", () => {
    expect(targets.map(({ type, name }) => `${type} ${name}`)).toEqual([
      "character Abel",
      "character élan",
      "character Zoé",
      "category Rebels",
      "category sailors"
    ])
    expect(targets[1]).toEqual({
      type: "character",
      id: 2,
      shortId: "el",
      name: "élan",
      portraitPath: "a/b.webp",
      isPrivate: true
    })
    expect(targets[4]).toEqual({
      type: "category",
      id: 8,
      name: "sailors",
      color: "blue",
      isPrivate: false
    })
  })

  it("says a character is private when one of its categories is", () => {
    expect(targets.filter(({ isPrivate }) => isPrivate).map(({ name }) => name)).toEqual([
      "Abel",
      "élan",
      "Rebels"
    ])
  })

  it("finds them without accents or case", () => {
    expect(findTargets(targets, "EL").map(({ name }) => name)).toEqual(["Abel", "élan", "Rebels"])
    expect(findTargets(targets, "")).toHaveLength(5)
    expect(findTargets(targets, "nobody")).toEqual([])
  })

  it("puts events last, by calendar then by date", () => {
    const event = (name: string, calendarId: number, day: number): RelationshipTarget => ({
      type: "event",
      id: day,
      name,
      isPrivate: false,
      event: {
        date: { day, month: 0, year: 1 },
        writtenDate: "",
        repeats: false,
        isOrphaned: false,
        calendar: { id: calendarId, shortId: "", name: "" }
      }
    })
    const sorted = sortTargets([
      event("A", 2, 1),
      event("B", 1, 9),
      event("D", 1, 3),
      event("C", 1, 3),
      rebels,
      ilse
    ])
    expect(sorted.map(({ name }) => name)).toEqual(["Ilse", "rebels", "C", "D", "B", "A"])
    expect(sorted.map(targetKind).filter((kind) => kind === "characters")).toHaveLength(2)
  })

  it("starts a category's name with a capital, and leaves a character's as it is", () => {
    expect(targetName(rebels)).toBe("Rebels")
    expect(targetName({ type: "character", name: "de Vries" })).toBe("de Vries")
  })
})
