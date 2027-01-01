import { describe, expect, it } from "vitest"
import {
  CHARACTERS_MAX,
  CHARACTER_CATEGORIES_MAX,
  CHARACTER_NAME_MAX,
  CHARACTER_PORTRAIT_MAX_BYTES,
  CHARACTER_PRONOUNS_MAX,
  CHARACTER_SECTIONS_MAX,
  CHARACTER_SUMMARY_MAX,
  SECTION_CONTENT_MAX,
  SECTION_TITLE_MAX,
  characterCategoriesSchema,
  characterChangesSchema,
  characterIssues,
  characterPortraitIssues,
  characterSchema,
  characterSectionOrderSchema,
  characterSectionPatchSchema,
  characterSectionSchema,
  isPrivateCharacter,
  isSecretCategory,
  isYearOnly,
  patchCharactersSchema
} from "@@/models/Characters"
import { CATEGORY_MAX, CATEGORY_NAME_MAX } from "@@/models/Category"
import type { RPGDate } from "@@/models/Date"

const date = (year: number, month = 0, day = 1): RPGDate => ({ day, month, year })
const yearOnly = (year: number) => date(year, -1)

const character = {
  name: "Ysolde Marrow",
  pronouns: "en:she/her, fr:elle",
  description: "Harbour captain.",
  hidden: false,
  calendarId: 11,
  birth: date(1418, 1, 4),
  death: yearOnly(1452),
  hiddenBirth: false,
  hiddenDeath: true,
  wiki: "https://wiki.example.org/ysolde"
}
const section = { title: "Story", content: "<p>Born on a barge.</p>", hidden: false }

describe("characterSchema", () => {
  const accepts = (change: object) => characterSchema.safeParse({ ...character, ...change }).success

  it("accepts a full character, and one with a name only", () => {
    expect(characterSchema.parse(character)).toEqual(character)
    expect(
      accepts({ description: null, calendarId: null, birth: null, death: null, wiki: null })
    ).toBe(true)
  })

  it("trims the name, the pronouns and the summary", () => {
    const parsed = characterSchema.parse({
      ...character,
      name: " Hask ",
      pronouns: " il/lui ",
      description: " Priest "
    })
    expect(parsed).toMatchObject({ name: "Hask", pronouns: "il/lui", description: "Priest" })
  })

  it("takes empty pronouns, and tells them from pronouns left out", () => {
    expect(characterSchema.parse({ ...character, pronouns: null }).pronouns).toBeNull()
    const { pronouns: _, ...without } = character
    expect(characterSchema.parse(without)).not.toHaveProperty("pronouns")
    expect(accepts({ pronouns: "x".repeat(CHARACTER_PRONOUNS_MAX) })).toBe(true)
  })

  it("takes up to 10 categories or none, and tells none from categories left out", () => {
    const parse = (categoryIds: number[]) =>
      characterSchema.parse({ ...character, categoryIds }).categoryIds
    const ids = Array.from({ length: CHARACTER_CATEGORIES_MAX }, (_, index) => index + 1)
    expect(parse(ids)).toEqual(ids)
    expect(parse([])).toEqual([])
    expect(characterSchema.parse(character)).not.toHaveProperty("categoryIds")
  })

  it("takes the categories hidden for the character, and tells none from left out", () => {
    const parse = (secretCategoryIds: number[]) =>
      characterSchema.parse({ ...character, categoryIds: [21, 22], secretCategoryIds })
        .secretCategoryIds
    expect(parse([22])).toEqual([22])
    expect(parse([])).toEqual([])
    expect(characterSchema.parse(character)).not.toHaveProperty("secretCategoryIds")
  })

  it.each([
    ["a category that is not an id", { categoryIds: [0] }],
    ["the same category twice", { categoryIds: [21, 21] }],
    ["a hidden category that is not an id", { secretCategoryIds: ["21"] }],
    ["the same hidden category twice", { secretCategoryIds: [21, 21] }],
    [
      "too many categories",
      { categoryIds: Array.from({ length: CHARACTER_CATEGORIES_MAX + 1 }, (_, index) => index + 1) }
    ],
    ["a blank name", { name: "  " }],
    ["a long name", { name: "x".repeat(CHARACTER_NAME_MAX + 1) }],
    ["long pronouns", { pronouns: "x".repeat(CHARACTER_PRONOUNS_MAX + 1) }],
    ["a long summary", { description: "x".repeat(CHARACTER_SUMMARY_MAX + 1) }],
    ["a missing visibility", { hidden: undefined }],
    ["a missing date switch", { hiddenDeath: undefined }],
    ["a date without a year", { birth: { day: 1, month: 0 } }],
    ["a link that is not a web address", { wiki: "javascript:alert(1)" }],
    ["an empty link", { wiki: "" }]
  ])("refuses %s", (_, change) => {
    expect(accepts(change)).toBe(false)
  })
})

describe("characterCategoriesSchema", () => {
  const parse = (categories: object[]) => characterCategoriesSchema.safeParse({ categories })

  it("trims names, and fills the colour and the visibility", () => {
    expect(
      parse([{ id: 1, name: " Crew ", color: "sky", hidden: true }, { name: "Gods" }])
    ).toEqual({
      success: true,
      data: {
        categories: [
          { id: 1, name: "Crew", color: "sky", hidden: true },
          { name: "Gods", color: "black", hidden: false }
        ]
      }
    })
  })

  it("takes from none to the limit", () => {
    const named = (count: number) => Array.from({ length: count }, (_, i) => ({ name: `C${i}` }))
    expect(parse([]).success).toBe(true)
    expect(parse(named(CATEGORY_MAX)).success).toBe(true)
    expect(parse(named(CATEGORY_MAX + 1)).success).toBe(false)
  })

  it.each([
    ["a blank name", [{ name: " " }], ["categories", 0, "name"]],
    ["a long name", [{ name: "x".repeat(CATEGORY_NAME_MAX + 1) }], ["categories", 0, "name"]],
    ["the same name twice", [{ name: "Crew" }, { name: " crew" }], ["categories", 1, "name"]],
    [
      "the same id twice",
      [
        { id: 1, name: "Crew" },
        { id: 1, name: "Gods" }
      ],
      ["categories", 1, "id"]
    ]
  ])("refuses %s", (_, categories, path) => {
    expect(parse(categories).error?.issues.map((issue) => issue.path)).toEqual([path])
  })
})

describe("patchCharactersSchema", () => {
  const accepts = (ids: number[], changes: object = { hidden: true }) =>
    patchCharactersSchema.safeParse({ ids, changes }).success

  it("adds and removes categories, changes the visibility, or both", () => {
    for (const changes of [
      { addCategoryIds: [21] },
      { removeCategoryIds: [21] },
      { hidden: false }
    ]) {
      expect(characterChangesSchema.parse(changes)).toEqual(changes)
    }
    expect(accepts([1, 2], { addCategoryIds: [21], removeCategoryIds: [22], hidden: true })).toBe(
      true
    )
  })

  it.each([
    ["nothing to change", {}],
    ["an unknown field", { hidden: true, name: "Hask" }],
    ["a category that is not an id", { addCategoryIds: ["21"] }],
    ["empty lists alone", { addCategoryIds: [], removeCategoryIds: [] }],
    ["a category both added and removed", { addCategoryIds: [21], removeCategoryIds: [22, 21] }],
    [
      "too many added categories",
      {
        addCategoryIds: Array.from(
          { length: CHARACTER_CATEGORIES_MAX + 1 },
          (_, index) => index + 1
        )
      }
    ]
  ])("refuses %s", (_, changes) => {
    expect(accepts([1], changes)).toBe(false)
  })

  it("takes one character at least, a whole world at most", () => {
    const ids = (count: number) => Array.from({ length: count }, (_, i) => i + 1)
    expect(accepts(ids(0))).toBe(false)
    expect(accepts(ids(CHARACTERS_MAX))).toBe(true)
    expect(accepts(ids(CHARACTERS_MAX + 1))).toBe(false)
  })
})

describe("isPrivateCharacter", () => {
  const category = (hidden: boolean) => ({ name: "Crew", hidden })

  it.each([
    ["public", false, [], false],
    ["in a public category", false, [category(false)], false],
    ["in a category hidden for them", false, [{ ...category(false), secret: true }], false],
    ["in a private category", false, [category(true)], true],
    ["in a private category hidden for them", false, [{ ...category(true), secret: true }], false],
    [
      "in two private categories, one hidden for them",
      false,
      [{ ...category(true), secret: true }, category(true)],
      true
    ],
    [
      "hidden, and in a category hidden for them",
      true,
      [{ ...category(true), secret: true }],
      true
    ],
    ["in a public and a private category", false, [category(false), category(true)], true],
    ["hidden", true, [], true],
    ["hidden, in a public category", true, [category(false)], true]
  ])("%s", (_, hidden, categories, expected) => {
    expect(isPrivateCharacter({ hidden, categories })).toBe(expected)
  })
})

describe("characterSectionSchema", () => {
  const accepts = (change: object) =>
    characterSectionSchema.safeParse({ ...section, ...change }).success

  it("accepts a section, with or without text", () => {
    expect(accepts({})).toBe(true)
    expect(accepts({ content: "" })).toBe(true)
    expect(accepts({ content: "x".repeat(SECTION_CONTENT_MAX) })).toBe(true)
  })

  it.each([
    ["a blank title", { title: " " }],
    ["a long title", { title: "x".repeat(SECTION_TITLE_MAX + 1) }],
    ["a long text", { content: "x".repeat(SECTION_CONTENT_MAX + 1) }],
    ["a missing visibility", { hidden: undefined }]
  ])("refuses %s", (_, change) => {
    expect(accepts(change)).toBe(false)
  })

  it("orders 1 to 20 sections", () => {
    const orders = (count: number) =>
      characterSectionOrderSchema.safeParse({ ids: Array.from({ length: count }, (_, i) => i + 1) })
        .success
    expect(orders(0)).toBe(false)
    expect(orders(CHARACTER_SECTIONS_MAX)).toBe(true)
    expect(orders(CHARACTER_SECTIONS_MAX + 1)).toBe(false)
  })
})

describe("characterSectionPatchSchema", () => {
  it("accepts any part of a section, and keeps the rest out", () => {
    expect(characterSectionPatchSchema.parse({ hidden: true })).toEqual({ hidden: true })
    expect(characterSectionPatchSchema.parse(section)).toEqual(section)
  })

  it.each([
    ["nothing to change", {}],
    ["only unknown fields", { position: 3 }],
    ["a blank title", { title: " " }]
  ])("refuses %s", (_, change) => {
    expect(characterSectionPatchSchema.safeParse(change).success).toBe(false)
  })
})

describe("characterIssues", () => {
  const issue = [{ code: "death_before_birth", field: "death" }]

  it.each([
    ["no dates", null, null],
    ["a birth alone", date(1418), null],
    ["a death alone", null, date(1452)],
    ["the same day", date(1418, 1, 4), date(1418, 1, 4)],
    ["a later day", date(1418, 1, 4), date(1418, 1, 5)],
    ["a later month, on an earlier day", date(1418, 1, 20), date(1418, 2, 1)],
    ["years before zero", date(-20), date(-5)],
    ["the same year, the birth's month unknown", yearOnly(1418), date(1418, 0, 1)],
    ["the same year, the death's month unknown", date(1418, 5, 1), yearOnly(1418)]
  ])("accepts %s", (_, birth, death) => {
    expect(characterIssues({ birth, death })).toEqual([])
  })

  it.each([
    ["an earlier year", date(1418), date(1417, 11, 30)],
    ["an earlier month", date(1418, 2, 1), date(1418, 1, 20)],
    ["an earlier day", date(1418, 1, 4), date(1418, 1, 3)],
    ["an earlier year, months unknown", yearOnly(1418), yearOnly(1417)]
  ])("refuses a death in %s", (_, birth, death) => {
    expect(characterIssues({ birth, death })).toEqual(issue)
  })
})

describe("isYearOnly", () => {
  it("is a date without a month", () => {
    expect(isYearOnly(yearOnly(1418))).toBe(true)
    expect(isYearOnly(date(1418))).toBe(false)
  })
})

describe("characterPortraitIssues", () => {
  const issue = (code: string) => ({ code, field: "portrait" })

  it.each([
    ["no file", null, ["missing"]],
    ["an empty file", { type: "image/webp", size: 0 }, ["missing"]],
    ["another type", { type: "image/gif", size: 1024 }, ["wrong_type"]],
    [
      "a file over the limit",
      { type: "image/png", size: CHARACTER_PORTRAIT_MAX_BYTES + 1 },
      ["too_large"]
    ],
    [
      "both",
      { type: "image/gif", size: CHARACTER_PORTRAIT_MAX_BYTES + 1 },
      ["wrong_type", "too_large"]
    ]
  ])("refuses %s", (_, file, codes) => {
    expect(characterPortraitIssues(file)).toEqual(codes.map(issue))
  })

  it.each(["image/webp", "image/jpeg", "image/png"])("accepts %s up to the limit", (type) => {
    expect(characterPortraitIssues({ type, size: CHARACTER_PORTRAIT_MAX_BYTES })).toEqual([])
  })
})

describe("isSecretCategory", () => {
  it("is a category hidden for one character, public or private", () => {
    const isSecret = (extra: object) => isSecretCategory({ name: "Rebels", ...extra })
    expect(isSecret({ secret: true })).toBe(true)
    expect(isSecret({})).toBe(false)
    expect(isSecret({ hidden: true })).toBe(false)
    expect(isSecret({ hidden: true, secret: true })).toBe(true)
  })
})
