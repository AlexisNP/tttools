import { describe, expect, it } from "vitest"
import {
  calendarFrame,
  nextMonthIndex,
  previousMonthIndex,
  sortMonths,
  stepMonth
} from "#shared/utils/calendar"
import { date, frame, months } from "./fixtures"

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

describe("stepMonth", () => {
  it("moves a month either way, across years, keeping the day", () => {
    expect(stepMonth(date(10, 0, 5), 1, frame)).toEqual(date(10, 1, 5))
    expect(stepMonth(date(10, 2, 5), 1, frame)).toEqual(date(10, 0, 6))
    expect(stepMonth(date(10, 0, 0), -1, frame)).toEqual(date(10, 2, -1))
  })

  it("gives the month's last day when the month is shorter", () => {
    expect(stepMonth(date(30, 0, 5), 1, frame)).toEqual(date(28, 1, 5))
    expect(stepMonth(date(31, 2, 5), -1, frame)).toEqual(date(28, 1, 5))
  })
})
