import { describe, expect, it } from "vitest"
import { CATEGORY_MAX } from "@@/models/Category"
import {
  CHARACTERS_EXPORT_FORMAT,
  CHARACTERS_EXPORT_VERSION,
  characterImportIssues,
  charactersExportSchema,
  importCharactersSchema
} from "@@/models/CharacterExport"
import {
  CHARACTERS_MAX,
  CHARACTER_CATEGORIES_MAX,
  CHARACTER_SECTIONS_MAX,
  SECTION_CONTENT_MAX
} from "@@/models/Characters"
import { RELATIONSHIPS_MAX } from "@@/models/Relationships"

const date = (year: number, month = 0, day = 1) => ({ day, month, year })
const file = {
  format: CHARACTERS_EXPORT_FORMAT,
  version: CHARACTERS_EXPORT_VERSION,
  exportedAt: "2026-12-31T10:00:00.000Z",
  calendars: [{ name: "Tides", months: ["Mist", "Frost"] }],
  categories: [
    { name: "Crew", color: "blue", hidden: false },
    { name: "Spies", hidden: true }
  ],
  characters: [
    { name: "Ilse", hidden: false },
    { name: "Mira", hidden: true }
  ]
}
const sent = {
  name: "Ilse",
  description: null,
  hidden: false,
  calendarId: null,
  birth: null,
  death: null,
  hiddenBirth: false,
  hiddenDeath: false,
  wiki: null,
  categories: [],
  sections: [],
  relationships: []
}

const paths = (result: { error?: { issues: { path: PropertyKey[] }[] } }) =>
  (result.error?.issues ?? []).map(({ path }) => path.join("."))
const withCharacter = (change: object) => ({
  ...file,
  characters: [{ ...file.characters[0], ...change }, file.characters[1]]
})
const filePaths = (change: object) => paths(charactersExportSchema.safeParse(withCharacter(change)))

describe("charactersExportSchema", () => {
  it("fills in what a character does not have", () => {
    const read = charactersExportSchema.parse(file)

    expect(read.categories[1]).toEqual({ name: "Spies", color: "black", hidden: true })
    expect(read.characters[0]).toEqual({
      name: "Ilse",
      pronouns: null,
      description: null,
      hidden: false,
      calendar: null,
      birth: null,
      death: null,
      hiddenBirth: false,
      hiddenDeath: false,
      wiki: null,
      portrait: null,
      categories: [],
      sections: [],
      relationships: []
    })
  })

  it("refuses another kind of file, a newer version, and a file with nobody", () => {
    const refused = (change: object) =>
      paths(charactersExportSchema.safeParse({ ...file, ...change }))

    expect(refused({ format: "leim-tools/calendar" })).toEqual(["format"])
    expect(refused({ version: CHARACTERS_EXPORT_VERSION + 1 })).toEqual(["version"])
    expect(refused({ characters: [] })).toEqual(["characters"])
    expect(paths(charactersExportSchema.safeParse(null))).toEqual([""])
  })

  it("never guesses whether a character is private", () => {
    expect(filePaths({ hidden: undefined })).toEqual(["characters.0.hidden"])
  })

  it("keeps the app's limits", () => {
    const section = { title: "Story", content: "", hidden: false }
    const relationship = { name: "ally", hidden: false, character: 1 }

    expect(filePaths({ name: " " })).toEqual(["characters.0.name"])
    expect(filePaths({ wiki: "javascript:alert(1)" })).toEqual(["characters.0.wiki"])
    expect(filePaths({ sections: Array(CHARACTER_SECTIONS_MAX + 1).fill(section) })).toEqual([
      "characters.0.sections"
    ])
    expect(
      filePaths({ sections: [{ ...section, content: "x".repeat(SECTION_CONTENT_MAX + 1) }] })
    ).toEqual(["characters.0.sections.0.content"])
    expect(filePaths({ relationships: Array(RELATIONSHIPS_MAX + 1).fill(relationship) })).toEqual([
      "characters.0.relationships"
    ])
    expect(
      filePaths({ categories: Array(CHARACTER_CATEGORIES_MAX + 1).fill({ category: 0 }) })
    ).toContain("characters.0.categories")
    expect(
      paths(
        charactersExportSchema.safeParse({
          ...file,
          characters: Array(CHARACTERS_MAX + 1).fill(file.characters[0])
        })
      )
    ).toEqual(["characters"])
    expect(
      paths(
        charactersExportSchema.safeParse({
          ...file,
          categories: Array.from({ length: CATEGORY_MAX + 1 }, (_, index) => ({
            name: `Category ${index}`,
            hidden: false
          }))
        })
      )
    ).toEqual(["categories"])
  })

  it("accepts a portrait of the archive only", () => {
    expect(filePaths({ portrait: "portraits/12.webp" })).toEqual([])
    for (const portrait of ["../12.webp", "portraits/../12.webp", "portraits/1.svg", "1.webp"]) {
      expect(filePaths({ portrait }), portrait).toEqual(["characters.0.portrait"])
    }
  })

  it("needs exactly one target for each relationship", () => {
    const relationship = { name: "ally", hidden: false }

    expect(filePaths({ relationships: [{ ...relationship, category: 1 }] })).toEqual([])
    expect(filePaths({ relationships: [relationship] })).toEqual(["characters.0.relationships.0"])
    expect(filePaths({ relationships: [{ ...relationship, character: 1, category: 1 }] })).toEqual([
      "characters.0.relationships.0"
    ])
  })

  it("refuses two categories with the same name", () => {
    const categories = [...file.categories, { name: " CREW ", hidden: false }]
    expect(paths(charactersExportSchema.safeParse({ ...file, categories }))).toEqual([
      "categories.2.name"
    ])
  })

  it("says where a character is wrong", () => {
    expect(filePaths({ calendar: 1 })).toEqual(["characters.0.calendar"])
    expect(filePaths({ categories: [{ category: 0 }, { category: 2 }] })).toEqual([
      "characters.0.categories.1"
    ])
    expect(filePaths({ relationships: [{ name: "ally", hidden: false, character: 2 }] })).toEqual([
      "characters.0.relationships.0"
    ])
    expect(filePaths({ birth: date(1420), death: date(1419) })).toEqual(["characters.0.death"])
  })
})

describe("characterImportIssues", () => {
  const issues = (change: object) =>
    characterImportIssues({
      calendars: file.calendars,
      categories: file.categories,
      characters: [
        { categories: [], relationships: [] },
        { categories: [], relationships: [], ...change }
      ]
    })

  it("finds nothing wrong with places that exist", () => {
    expect(
      issues({
        calendar: 0,
        categories: [{ category: 0 }, { category: 1 }],
        relationships: [{ character: 0 }, { character: 0 }, { category: 1 }]
      })
    ).toEqual([])
  })

  it("finds places outside their list", () => {
    expect(
      issues({
        calendar: 1,
        categories: [{ category: 2 }],
        relationships: [{ character: 0 }, { character: 2 }, { category: 2 }]
      })
    ).toEqual([
      { code: "unknown_place", character: 1, field: "calendar" },
      { code: "unknown_place", character: 1, field: "categories", item: 0 },
      { code: "unknown_place", character: 1, field: "relationships", item: 1 },
      { code: "unknown_place", character: 1, field: "relationships", item: 2 }
    ])
  })

  it("finds a category sent twice, a relationship with oneself, and a death before the birth", () => {
    expect(issues({ categories: [{ category: 1 }, { category: 1 }] })).toEqual([
      { code: "same_category", character: 1, field: "categories", item: 1 }
    ])
    expect(issues({ relationships: [{ character: 1 }] })).toEqual([
      { code: "self_relationship", character: 1, field: "relationships", item: 0 }
    ])
    expect(issues({ birth: date(1420, 1), death: date(1420, 0) })).toEqual([
      { code: "death_before_birth", character: 1, field: "death" }
    ])
  })
})

describe("importCharactersSchema", () => {
  const sentPaths = (change: object, categories: object[] = []) =>
    paths(importCharactersSchema.safeParse({ categories, characters: [{ ...sent, ...change }] }))

  it("accepts a character with a name only, and refuses an empty list", () => {
    expect(sentPaths({})).toEqual([])
    expect(paths(importCharactersSchema.safeParse({ categories: [], characters: [] }))).toEqual([
      "characters"
    ])
  })

  it("accepts a relationship with a character of the world", () => {
    const relationship = { name: "ally", hidden: false }

    expect(sentPaths({ relationships: [{ ...relationship, characterId: 12 }] })).toEqual([])
    expect(
      sentPaths({ relationships: [{ ...relationship, characterId: 12, category: 0 }] }, [
        { name: "Crew", hidden: false }
      ])
    ).toEqual(["characters.0.relationships.0"])
  })

  it("checks places and categories as the file does", () => {
    const crew = { name: "Crew", hidden: false }

    expect(sentPaths({ categories: [{ category: 0, secret: true }] }, [crew])).toEqual([])
    expect(sentPaths({ categories: [{ category: 1, secret: true }] }, [crew])).toEqual([
      "characters.0.categories.0"
    ])
    expect(sentPaths({}, [crew, crew])).toEqual(["categories.1.name"])
    expect(sentPaths({ relationships: [{ name: "me", hidden: false, character: 0 }] })).toEqual([
      "characters.0.relationships.0"
    ])
  })
})
