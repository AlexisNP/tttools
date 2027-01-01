import { describe, expect, it } from "vitest"
import type { CalendarCharacter } from "@@/models/Characters"
import type { RPGDate } from "@@/models/Date"
import {
  calendarFrame,
  characterDatesBetween,
  characterForVisitors,
  eventOccurrences,
  isPrivateCharacterDate,
  monthBounds,
  nearestCharacterDateOutside,
  yearBounds,
  type CalendarFrame
} from "#shared/utils/calendar"
import { date, frame, months } from "./fixtures"

type Life = Pick<CalendarCharacter, "birth" | "death">

const inYear = (year: number) => date(1, -1, year)

const between = (life: Life, [from, to]: [RPGDate, RPGDate], calendar: CalendarFrame = frame) =>
  characterDatesBetween(life, from, to, calendar).map(
    ({ kind, date: { day, month, year }, age }) =>
      `${kind}${age === undefined ? "" : ` ${age}`}: ${day}/${month}/${year}`
  )
const years = (from: number, to: number) => yearBounds(from, frame, to)

describe("characterDatesBetween", () => {
  const life = { birth: date(12, 1, 5), death: date(3, 2, 8) }

  it("gives the birth, a birthday each year, then the death", () => {
    expect(between(life, years(0, 20))).toEqual([
      "birth: 12/1/5",
      "birthday 1: 12/1/6",
      "birthday 2: 12/1/7",
      "birthday 3: 12/1/8",
      "death: 3/2/8"
    ])
  })

  it("keeps to the period, both ends included", () => {
    expect(between(life, monthBounds(1, 7, frame))).toEqual(["birthday 2: 12/1/7"])
    expect(between(life, monthBounds(2, 7, frame))).toEqual([])
    expect(between(life, monthBounds(1, 4, frame))).toEqual([])
    expect(between(life, monthBounds(1, 9, frame))).toEqual([])
    expect(between(life, [date(12, 1, 5), date(12, 1, 6)])).toEqual([
      "birth: 12/1/5",
      "birthday 1: 12/1/6"
    ])
    expect(between(life, [date(13, 1, 5), date(11, 1, 6)])).toEqual([])
  })

  it("goes on for the living, however far", () => {
    expect(between({ birth: life.birth }, monthBounds(1, 90_005, frame))).toEqual([
      "birthday 90000: 12/1/90005"
    ])
  })

  it("counts across year 0", () => {
    expect(between({ birth: date(1, 0, -2) }, years(-3, 1))).toEqual([
      "birth: 1/0/-2",
      "birthday 1: 1/0/-1",
      "birthday 2: 1/0/0",
      "birthday 3: 1/0/1"
    ])
  })

  it("has no birthday after the death, but one on its day", () => {
    const { birth } = life
    expect(between({ birth, death: date(11, 1, 6) }, years(6, 9))).toEqual(["death: 11/1/6"])
    expect(between({ birth, death: date(12, 1, 6) }, years(6, 9))).toEqual([
      "birthday 1: 12/1/6",
      "death: 12/1/6"
    ])
    expect(between({ birth, death: birth }, years(0, 9))).toEqual([
      "birth: 12/1/5",
      "death: 12/1/5"
    ])
  })

  it("shows nothing for a date with its year only", () => {
    expect(between({ birth: inYear(5), death: life.death }, years(0, 20))).toEqual(["death: 3/2/8"])
    expect(between({ birth: life.birth, death: inYear(8) }, years(0, 20))).toEqual([
      "birth: 12/1/5",
      "birthday 1: 12/1/6",
      "birthday 2: 12/1/7"
    ])
    expect(between({ birth: life.birth, death: inYear(5) }, years(0, 20))).toEqual([
      "birth: 12/1/5"
    ])
    expect(between({ birth: null, death: null }, years(0, 20))).toEqual([])
  })

  it("shows nothing for a day its calendar no longer has", () => {
    expect(between({ birth: date(31, 1, 5), death: life.death }, years(0, 20))).toEqual([
      "death: 3/2/8"
    ])
    expect(between({ birth: life.birth, death: date(40, 2, 6) }, years(0, 20))).toEqual([
      "birth: 12/1/5"
    ])
  })

  it("skips the same years as a yearly event", () => {
    const leap = calendarFrame(months, [
      { month: 1, days: 1, every: 4, offset: 0 },
      { month: 1, days: -1, every: 100, offset: 0 }
    ])
    const cut = calendarFrame(
      months,
      [],
      [
        {
          name: "Kings",
          acronym: "K",
          start: date(1, 0, 0),
          end: date(12, 1, 5),
          resetYears: true,
          endsYear: true
        }
      ]
    )
    expect(between({ birth: date(29, 1, 4) }, years(4, 12), leap)).toEqual([
      "birth: 29/1/4",
      "birthday 4: 29/1/8",
      "birthday 8: 29/1/12"
    ])

    for (const [calendar, birth] of [
      [leap, date(29, 1, -8)],
      [leap, date(28, 1, 99)],
      [cut, date(13, 1, -2)],
      [cut, date(12, 1, 3)]
    ] as const) {
      const [from, to] = yearBounds(-10, calendar, 210)
      const yearly = { startDate: birth, repeat: { unit: "year", every: 1 } as const }
      const dates = characterDatesBetween({ birth }, from, to, calendar)
      expect(dates.map((shown) => shown.date)).toEqual(
        eventOccurrences(yearly, from, to, calendar).map(({ startDate }) => startDate)
      )
      expect(dates.length).toBeGreaterThan(40)
    }
  })
})

describe("nearestCharacterDateOutside", () => {
  const lives: Life[] = [
    { birth: date(12, 1, 2), death: date(3, 2, 8) },
    { birth: date(1, 0, 4), death: null },
    { birth: null, death: date(20, 0, 7) }
  ]
  const nearest = (year: number, direction: "next" | "prev", characters = lives) =>
    nearestCharacterDateOutside(characters, ...yearBounds(year, frame), direction, frame)

  it("gives the closest birth or death on that side, passing over birthdays", () => {
    expect(nearest(5, "next")).toEqual(date(20, 0, 7))
    expect(nearest(5, "prev")).toEqual(date(1, 0, 4))
    expect(nearest(4, "prev")).toEqual(date(12, 1, 2))
    expect(nearest(7, "next")).toEqual(date(3, 2, 8))
  })

  it("gives nothing when there is none further", () => {
    expect(nearest(8, "next")).toBeNull()
    expect(nearest(2, "prev")).toBeNull()
    expect(nearest(5, "next", [])).toBeNull()
  })

  it("passes over dates the calendar cannot place", () => {
    const placeless = [{ birth: inYear(9), death: date(99, 1, 10) }]
    expect(nearest(5, "next", placeless)).toBeNull()
  })
})

describe("characterForVisitors", () => {
  const character: CalendarCharacter = {
    id: 1,
    shortId: "ilse",
    name: "Ilse",
    hidden: false,
    birth: date(12, 1, 5),
    death: date(3, 2, 8)
  }

  it("leaves out private characters and those moderators hid", () => {
    expect(characterForVisitors({ ...character, hidden: true })).toBeNull()
    const category = { id: 4, name: "traitors", hidden: true }
    expect(characterForVisitors({ ...character, categories: [category] })).toBeNull()
    expect(
      characterForVisitors({ ...character, categories: [{ ...category, hidden: false }] })
    ).not.toBeNull()
    expect(
      characterForVisitors({ ...character, moderation: { hiddenAt: "2026-12-27T00:00:00Z" } })
    ).toBeNull()
    expect(characterForVisitors({ ...character, moderation: { hiddenAt: null } })).not.toBeNull()
  })

  it("removes the categories hidden for the character, and keeps the others", () => {
    const merchants = { id: 5, name: "merchants" }
    const rebels = { id: 6, name: "rebels", secret: true }
    expect(characterForVisitors({ ...character, categories: [merchants, rebels] })).toEqual({
      ...character,
      categories: [merchants]
    })
    expect(characterForVisitors({ ...character, categories: [rebels] })?.categories).toEqual([])
    const traitors = { id: 4, name: "traitors", hidden: true, secret: true }
    expect(characterForVisitors({ ...character, categories: [merchants, traitors] })).toEqual({
      ...character,
      categories: [merchants]
    })
  })

  it("removes hidden dates, and any sign of them", () => {
    expect(characterForVisitors({ ...character, hiddenBirth: false, hiddenDeath: false })).toEqual(
      character
    )
    expect(characterForVisitors({ ...character, hiddenBirth: true })).toEqual({
      ...character,
      birth: null
    })

    const alive = characterForVisitors({ ...character, hiddenDeath: true })!
    expect(alive).toEqual({ ...character, death: null })
    expect(alive).not.toHaveProperty("hiddenDeath")
    expect(between(alive, years(8, 10))).toEqual([
      "birthday 3: 12/1/8",
      "birthday 4: 12/1/9",
      "birthday 5: 12/1/10"
    ])
  })
})

describe("isPrivateCharacterDate", () => {
  const character: CalendarCharacter = { id: 1, shortId: "ilse", name: "Ilse", hidden: false }
  const kinds = ["birth", "birthday", "death"] as const
  const privateKinds = (extra: Partial<CalendarCharacter>) =>
    kinds.filter((kind) => isPrivateCharacterDate({ ...character, ...extra }, kind))

  it("follows the character, then the date itself", () => {
    expect(privateKinds({})).toEqual([])
    expect(privateKinds({ hidden: true })).toEqual(kinds)
    const traitors = { id: 4, name: "traitors", hidden: true }
    expect(privateKinds({ categories: [traitors] })).toEqual(kinds)
    expect(privateKinds({ categories: [{ ...traitors, secret: true }] })).toEqual([])
    expect(privateKinds({ hiddenBirth: true })).toEqual(["birth", "birthday"])
    expect(privateKinds({ hiddenDeath: true })).toEqual(["death"])
  })
})
