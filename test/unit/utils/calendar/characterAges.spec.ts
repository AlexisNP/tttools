import { describe, expect, it } from "vitest"
import type { CalendarCharacter } from "@@/models/Characters"
import type { RPGDate } from "@@/models/Date"
import {
  calendarFrame,
  characterAgeOn,
  characterAgesDuring,
  type CalendarFrame,
  type CharacterAge
} from "#shared/utils/calendar"
import { date, frame, months } from "./fixtures"

type Life = Pick<CalendarCharacter, "birth" | "death">

const inYear = (year: number) => date(1, -1, year)
const brief = (age: CharacterAge | null) => age && [age.state, ...age.years].join(" ")
const on = (life: Life, day: RPGDate, calendar: CalendarFrame = frame) =>
  brief(characterAgeOn(life, day, calendar))

describe("characterAgeOn", () => {
  const birth = date(12, 1, 5)

  it("grows on the birthday, not the day before", () => {
    expect(on({ birth }, date(11, 1, 5))).toBe("unborn")
    expect(on({ birth }, birth)).toBe("alive 0")
    expect(on({ birth }, date(11, 1, 6))).toBe("alive 0")
    expect(on({ birth }, date(12, 1, 6))).toBe("alive 1")
    expect(on({ birth }, date(30, 0, 39))).toBe("alive 33")
    expect(on({ birth }, date(1, 2, 39))).toBe("alive 34")
  })

  it("stops at the death, its day included", () => {
    const life = { birth, death: date(3, 2, 8) }
    expect(on(life, date(2, 2, 8))).toBe("alive 3")
    expect(on(life, date(3, 2, 8))).toBe("dead 3")
    expect(on(life, date(1, 0, 900))).toBe("dead 3")
    expect(on({ birth, death: date(12, 1, 8) }, date(1, 0, 9))).toBe("dead 3")
    expect(on({ birth, death: date(11, 1, 8) }, date(1, 0, 9))).toBe("dead 2")
    expect(on({ birth, death: birth }, birth)).toBe("dead 0")
  })

  it("counts across year 0", () => {
    expect(on({ birth: date(12, 1, -3) }, date(12, 1, 2))).toBe("alive 5")
    expect(on({ birth: date(12, 1, -3) }, date(11, 1, -1))).toBe("alive 1")
  })

  it("gives two ages from a year-only birth", () => {
    const life = { birth: inYear(5) }
    expect(on(life, date(31, 2, 4))).toBe("unborn")
    expect(on(life, date(1, 0, 5))).toBe("birthYear 0")
    expect(on(life, date(1, 0, 6))).toBe("alive 0 1")
    expect(on(life, date(1, 0, 68))).toBe("alive 62 63")
  })

  it("gives two ages from a year-only death, without guessing its day", () => {
    const life = { birth, death: inYear(8) }
    expect(on(life, date(31, 2, 7))).toBe("alive 2")
    expect(on(life, date(1, 0, 8))).toBe("deathYear 2 3")
    expect(on(life, date(1, 0, 9))).toBe("dead 2 3")
    expect(on({ birth: inYear(5), death: date(3, 2, 8) }, date(3, 2, 8))).toBe("dead 2 3")
  })

  it("handles a birth and a death in the same year, known by the year only", () => {
    const life = { birth: inYear(5), death: inYear(5) }
    expect(on(life, date(1, 0, 4))).toBe("unborn")
    expect(on(life, date(1, 0, 5))).toBe("deathYear 0")
    expect(on(life, date(1, 0, 6))).toBe("dead 0")
    expect(on({ birth, death: inYear(5) }, date(11, 1, 5))).toBe("unborn")
  })

  it("turns a year older the day after a leap day the year does not have", () => {
    const leaps = calendarFrame(months, [{ month: 1, every: 4, offset: 0, days: 1 }])
    const life = { birth: date(29, 1, 4) }
    expect(on(life, date(28, 1, 5), leaps)).toBe("alive 0")
    expect(on(life, date(1, 2, 5), leaps)).toBe("alive 1")
    expect(on(life, date(29, 1, 8), leaps)).toBe("alive 4")
  })

  it("reads a day the calendar no longer has as its year only", () => {
    expect(on({ birth: date(1, 7, 5) }, date(1, 0, 8))).toBe("alive 2 3")
    expect(on({ birth: date(31, 1, 5) }, date(1, 0, 5))).toBe("birthYear 0")
    expect(on({ birth, death: date(31, 1, 8) }, date(1, 0, 9))).toBe("dead 2 3")
  })

  it("gives none without a birth", () => {
    expect(on({ birth: null, death: date(1, 0, 5) }, date(1, 0, 9))).toBeNull()
  })
})

describe("characterAgesDuring", () => {
  const during = (life: Life, start: RPGDate, end?: RPGDate | null) =>
    characterAgesDuring(life, start, end, frame).map(brief)
  const life = { birth: date(12, 1, 5), death: date(20, 1, 8) }

  it("gives one age, or the first and the last when it changes", () => {
    expect(during(life, date(10, 1, 7))).toEqual(["alive 1"])
    expect(during(life, date(10, 1, 7), date(11, 1, 7))).toEqual(["alive 1"])
    expect(during(life, date(10, 1, 7), date(12, 1, 7))).toEqual(["alive 1", "alive 2"])
    expect(during(life, date(1, 1, 5), date(12, 1, 5))).toEqual(["unborn", "alive 0"])
    expect(during(life, date(15, 1, 8), date(21, 1, 8))).toEqual(["alive 3", "dead 3"])
  })

  it("gives none without a birth", () => {
    expect(during({ birth: null }, date(1, 0, 5), date(1, 0, 6))).toEqual([])
  })
})
