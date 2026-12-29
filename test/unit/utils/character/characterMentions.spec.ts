import { describe, expect, it } from "vitest"
import type { CalendarCharacter } from "@@/models/Characters"
import { MENTION_ROWS, mentionRows, splitAtMatch } from "~/utils/character/characterMentions"

const people = (...names: string[]): CalendarCharacter[] =>
  names.map((name, index) => ({ id: index + 1, shortId: `person-${index}`, name, hidden: false }))
const names = (rows: CalendarCharacter[]) => rows.map(({ name }) => name)

describe("mentionRows", () => {
  it("gives the names that start with the text first, each group sorted by name", () => {
    const characters = people("Ysolde Aldane", "Aldren", "Hask", "Aldith", "Old Aldo")
    expect(names(mentionRows(characters, "ald", "en"))).toEqual([
      "Aldith",
      "Aldren",
      "Old Aldo",
      "Ysolde Aldane"
    ])
  })

  it.each([
    ["maelle", "Maëlle d'Orsenne"],
    ["maëlle d’o", "Maëlle d'Orsenne"],
    ["OE", "Œrik"]
  ])("finds %s without accents, capitals or punctuation", (query, name) => {
    expect(names(mentionRows(people("Hask", "Maëlle d'Orsenne", "Œrik"), query, "fr"))).toEqual([
      name
    ])
  })

  it("gives the first names when nothing is typed, and never more than the limit", () => {
    const characters = people(...Array.from({ length: 12 }, (_, index) => `Guard ${12 - index}`))
    const rows = names(mentionRows(characters, "", "en"))
    expect(rows).toHaveLength(MENTION_ROWS)
    expect(rows.slice(0, 2)).toEqual(["Guard 1", "Guard 2"])
  })
})

describe("splitAtMatch", () => {
  it.each([
    ["Aldren Voss", "ald", ["", "Ald", "ren Voss"]],
    ["Aldren Voss", "voss", ["Aldren ", "Voss", ""]],
    ["Maëlle d'Orsenne", "elledo", ["Ma", "ëlle d'O", "rsenne"]],
    ["Mae\u0308lle", "mael", ["", "Maël", "le"]],
    ["Œrik", "o", ["", "Œ", "rik"]],
    ["Hask", "", ["Hask", "", ""]],
    ["Hask", "z", ["Hask", "", ""]]
  ])("splits %s at %s", (name, query, parts) => {
    expect(splitAtMatch(name, query)).toEqual(parts)
  })
})
