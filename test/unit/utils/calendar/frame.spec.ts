import { describe, expect, it } from "vitest"
import {
  calendarFrame,
  nextMonthIndex,
  previousMonthIndex,
  sortMonths
} from "#shared/utils/calendar"
import { months } from "./fixtures"

describe("sortMonths", () => {
  it("orders months by position without touching the input", () => {
    const shuffled = [months[2]!, months[0]!, months[1]!]

    expect(sortMonths(shuffled).map((m) => m.name)).toEqual(["Primo", "Secundo", "Tertio"])
    expect(shuffled[0]!.name).toBe("Tertio")
  })
})

describe("calendarFrame", () => {
  it("sorts the months and sums their days", () => {
    const shuffled = calendarFrame([months[2]!, months[0]!, months[1]!])

    expect(shuffled.months.map((m) => m.name)).toEqual(["Primo", "Secundo", "Tertio"])
    expect(shuffled.baseDaysPerYear).toBe(89)
    expect(shuffled.averageDaysPerYear).toBe(89)
    expect(shuffled.regularMonthsPerYear).toBe(3)
  })
})

describe("nextMonthIndex / previousMonthIndex", () => {
  it("moves within the year", () => {
    expect(nextMonthIndex(0, 3)).toBe(1)
    expect(previousMonthIndex(2, 3)).toBe(1)
  })

  it("wraps around the ends of the year", () => {
    expect(nextMonthIndex(2, 3)).toBe(0)
    expect(previousMonthIndex(0, 3)).toBe(2)
  })
})
