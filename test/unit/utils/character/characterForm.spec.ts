import { describe, expect, it } from "vitest"
import type { Calendar } from "@@/models/CalendarConfig"
import type { Character } from "@@/models/Characters"
import {
  datesOnCalendar,
  isDeathFirst,
  isSameSection,
  isSectionTooLong,
  isValidFormCharacter,
  isValidFormWiki,
  toCharacter,
  toFormCharacter,
  toSection
} from "~/utils/character/characterForm"

const calendar = (id: number, isMain = false) =>
  ({ id, isMain, months: [{ name: "Primo" }, { name: "Secundo" }] }) as unknown as Calendar
const calendars = [calendar(1), calendar(2, true)]
const birth = { day: 4, month: 1, year: 10 }
const character = (overrides: Partial<Character> = {}): Character => ({
  id: 7,
  shortId: "abc",
  name: "Ilse",
  hidden: true,
  calendarId: 1,
  ...overrides
})
const form = (overrides: Partial<Character> = {}, list = calendars) =>
  toFormCharacter(character(overrides), list)

describe("toFormCharacter", () => {
  it("goes back and forth without changing anything", () => {
    const stored = {
      pronouns: "en:she/her,fr:elle",
      description: "Harbour master",
      birth,
      death: { day: 1, month: -1, year: 60 },
      hiddenDeath: true,
      wiki: "https://example.com"
    }
    expect(
      toCharacter(
        form({
          ...stored,
          categories: [
            { id: 5, name: "merchants" },
            { id: 3, name: "sailors", color: "blue", secret: true }
          ]
        })
      )
    ).toEqual({
      name: "Ilse",
      categoryIds: [5, 3],
      secretCategoryIds: [3],
      hidden: true,
      calendarId: 1,
      hiddenBirth: false,
      ...stored
    })
    expect(form(stored).birth.yearOnly).toBe(false)
    expect(form(stored).death.yearOnly).toBe(true)
  })

  it("starts a new character empty, private and in the main calendar", () => {
    expect(toCharacter(toFormCharacter(undefined, calendars))).toEqual({
      name: "",
      pronouns: null,
      description: null,
      categoryIds: [],
      secretCategoryIds: [],
      hidden: true,
      calendarId: 2,
      birth: null,
      death: null,
      hiddenBirth: false,
      hiddenDeath: false,
      wiki: null
    })
  })

  it("copies the dates, which the date picker changes in place", () => {
    form({ birth }).birth.date!.day = 9
    expect(birth.day).toBe(4)
  })

  it("offers the main calendar and keeps the years when the dates have none", () => {
    for (const calendarId of [null, 99]) {
      expect(form({ calendarId, birth })).toMatchObject({
        calendarId: 2,
        birth: { date: { day: 1, month: -1, year: 10 }, yearOnly: true },
        death: { date: null, yearOnly: false }
      })
    }
  })

  it("keeps the year of a month the calendar does not have", () => {
    expect(form({ birth: { ...birth, month: 2 } }).birth.date?.month).toBe(-1)
  })

  it("asks for years only in a world without a calendar", () => {
    expect(form({ calendarId: null }, [])).toMatchObject({
      calendarId: null,
      birth: { date: null, yearOnly: true }
    })
  })

  it("empties blank fields", () => {
    expect(
      toCharacter({ ...form(), name: " Ilse ", pronouns: " ", description: "  ", wiki: " " })
    ).toMatchObject({
      name: "Ilse",
      pronouns: null,
      description: null,
      wiki: null
    })
  })
})

describe("isValidFormCharacter", () => {
  it("needs a name, a web link and a death after the birth", () => {
    expect(isValidFormCharacter(form())).toBe(true)
    expect(isValidFormCharacter({ ...form(), name: "  " })).toBe(false)
    expect(isValidFormCharacter({ ...form(), wiki: "javascript:alert(1)" })).toBe(false)
    expect(isValidFormWiki("example.com")).toBe(false)
    expect(isValidFormWiki("https://example.com")).toBe(true)

    const backwards = form({ birth, death: { ...birth, year: 9 } })
    expect(isDeathFirst(backwards)).toBe(true)
    expect(isValidFormCharacter(backwards)).toBe(false)
  })
})

describe("datesOnCalendar", () => {
  const death = { ...birth, year: 40 }
  const yearOnly = { day: 1, month: -1, year: 40 }

  it("tells which full dates the calendar shows", () => {
    expect(datesOnCalendar(form({ birth, death }))).toBe("both")
    expect(datesOnCalendar(form({ birth }))).toBe("birth")
    expect(datesOnCalendar(form({ death }))).toBe("death")
    expect(datesOnCalendar(form({ birth, death: yearOnly }))).toBe("birth")
  })

  it("tells nothing without a full date or a calendar", () => {
    expect(datesOnCalendar(form())).toBeNull()
    expect(datesOnCalendar(form({ birth: yearOnly }))).toBeNull()
    expect(datesOnCalendar(form({ calendarId: null, birth }, []))).toBeNull()
  })
})

describe("sections", () => {
  const section = (overrides = {}) => ({ title: "Story", content: "", hidden: false, ...overrides })

  it("reads an empty editor as no text", () => {
    expect(toSection(section({ title: " Story ", content: "<p></p>" }))).toEqual(section())
    expect(isSameSection(section(), section({ content: "<p> </p>" }))).toBe(true)
    expect(isSameSection(section(), section({ hidden: true }))).toBe(false)
    expect(isSameSection(section(), section({ content: "<p>a</p>" }))).toBe(false)
  })

  it("counts the formatting in the length", () => {
    expect(isSectionTooLong(section({ content: "a".repeat(20_000) }))).toBe(false)
    expect(isSectionTooLong(section({ content: "a".repeat(20_001) }))).toBe(true)
  })
})
