import { describe, expect, it } from "vitest"
import {
  CHARACTER_NAME_MAX,
  CHARACTER_PORTRAIT_MAX_BYTES,
  CHARACTER_PRONOUNS_MAX,
  CHARACTER_SECTIONS_MAX,
  CHARACTER_SUMMARY_MAX,
  SECTION_CONTENT_MAX,
  SECTION_TITLE_MAX,
  characterIssues,
  characterPortraitIssues,
  characterSchema,
  characterSectionOrderSchema,
  characterSectionPatchSchema,
  characterSectionSchema,
  isYearOnly
} from "@@/models/Characters"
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

  it.each([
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
