import { describe, expect, it } from "vitest"
import {
  cardDates,
  characterAge,
  characterDate,
  type DateWriter
} from "~/utils/character/characterDates"

const inYear = (year: number) => ({ day: 1, month: -1, year })

describe("cardDates", () => {
  it("names the years a card shows", () => {
    expect(cardDates({ birth: inYear(1377), death: inYear(1449) })).toEqual({
      key: "lived",
      years: { birth: 1377, death: 1449 }
    })
    expect(cardDates({ birth: inYear(0), death: null })).toEqual({
      key: "bornIn",
      years: { year: 0 }
    })
    expect(cardDates({ death: inYear(-20) })).toEqual({ key: "diedIn", years: { year: -20 } })
    expect(cardDates({ birth: null, death: null })).toBeNull()
  })
})

describe("characterDate", () => {
  const months = ["Primo", "Secundo"]
  const writer: DateWriter = {
    getMonthName: (month) => months[month] ?? "",
    formatBareDate: ({ day, month, year }) => `${day} ${months[month]} ${year}`,
    formatYear: ({ day, month, year }) => (day === 1 && month === 0 ? `${year - 100} AL` : "?")
  }

  it("writes the full date, or the year alone when its month is not known", () => {
    expect(characterDate({ day: 4, month: 1, year: 210 }, writer)).toBe("4 Secundo 210")
    expect(characterDate(inYear(210), writer)).toBe("110 AL")
    expect(characterDate({ day: 4, month: 9, year: 210 }, writer)).toBe("110 AL")
  })

  it("keeps the plain year without the calendar", () => {
    expect(characterDate({ day: 4, month: 1, year: 210 }, null)).toBe("210")
  })
})

describe("characterAge", () => {
  const today = { day: 10, month: 1, year: 5 }
  const age = (birth: object, death?: object) =>
    characterAge({ birth: { ...today, ...birth }, death: death && { ...today, ...death } }, today)

  it("counts whole years, up to today or to the death", () => {
    expect(age({ year: 0 })).toBe(5)
    expect(age({ year: -28, day: 11 })).toBe(32)
    expect(age({ year: 0, month: 2, day: 1 })).toBe(4)
    expect(age({ year: 0, month: 0, day: 30 })).toBe(5)
    expect(age({ year: 0 }, { year: 3, day: 9 })).toBe(2)
    expect(age({})).toBe(0)
  })

  it("gives none when a date is a year only, missing or still to come", () => {
    expect(age({ month: -1, day: 1, year: 0 })).toBeNull()
    expect(age({ year: 0 }, { month: -1, day: 1 })).toBeNull()
    expect(age({ year: 6 })).toBeNull()
    expect(characterAge({ birth: null }, today)).toBeNull()
  })
})
