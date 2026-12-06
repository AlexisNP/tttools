import { describe, expect, it } from "vitest"
import type { DateShiftUnit, RPGDate } from "@@/models/Date"
import {
  describeDuration,
  describeRelativeDate,
  rpgDaysBetween,
  shiftDate,
  weekdayOf,
  wholeMonthsBetween
} from "#shared/utils/calendar"
import { date, frame } from "./fixtures"

describe("describeRelativeDate", () => {
  const base = date(10, 1, 5)
  const describe_ = (target: RPGDate, formatting?: "compact" | "complex", from = base) =>
    describeRelativeDate(from, target, frame, formatting)

  describe("complex formatting", () => {
    it("names today and the closest days", () => {
      expect(describe_(date(10, 1, 5))).toEqual({ key: "today" })
      expect(describe_(date(11, 1, 5))).toEqual({ key: "tomorrow" })
      expect(describe_(date(12, 1, 5))).toEqual({ key: "afterTomorrow" })
      expect(describe_(date(9, 1, 5))).toEqual({ key: "yesterday" })
      expect(describe_(date(8, 1, 5))).toEqual({ key: "beforeYesterday" })
    })

    it("names the closest days across month and year boundaries", () => {
      expect(describe_(date(1, 2, 5), "complex", date(28, 1, 5))).toEqual({ key: "tomorrow" })
      expect(describe_(date(1, 0, 6), "complex", date(31, 2, 5))).toEqual({ key: "tomorrow" })
      expect(describe_(date(30, 2, 5), "complex", date(1, 0, 6))).toEqual({
        key: "beforeYesterday"
      })
    })

    it("counts days within the same month", () => {
      expect(describe_(date(20, 1, 5))).toEqual({ key: "xDaysNext", params: { days: 10 } })
      expect(describe_(date(1, 1, 5))).toEqual({ key: "xDaysAgo", params: { days: 9 } })
    })

    it("counts a month only once its day is reached", () => {
      // base is 10 Secundo 5
      expect(describe_(date(10, 2, 5))).toEqual({ key: "xMonthsNext", params: { months: 1 } })
      expect(describe_(date(9, 2, 5))).toEqual({ key: "xDaysNext", params: { days: 27 } })
      expect(describe_(date(10, 0, 5))).toEqual({ key: "xMonthsAgo", params: { months: 1 } })
      expect(describe_(date(30, 0, 5))).toEqual({ key: "xDaysAgo", params: { days: 10 } })
    })

    it("groups months into years across years", () => {
      expect(describe_(date(10, 1, 7))).toEqual({ key: "xYearsNext", params: { years: 2 } })
      expect(describe_(date(10, 2, 7))).toEqual({
        key: "xYearsAndMonthsNext",
        params: { years: 2, months: 1 }
      })
      expect(describe_(date(10, 0, 6))).toEqual({ key: "xMonthsNext", params: { months: 2 } })
      expect(describe_(date(10, 1, 2))).toEqual({ key: "xYearsAgo", params: { years: 3 } })
    })

    it("handles negative years", () => {
      expect(describe_(date(1, 0, -3), "complex", date(1, 0, 3))).toEqual({
        key: "xYearsAgo",
        params: { years: 6 }
      })
    })
  })

  // These were wrong before the logic moved out of CalendarStore
  describe("year boundaries (regressions)", () => {
    it("counts a full year back from the first month of a year", () => {
      expect(describe_(date(1, 0, 4), "complex", date(1, 0, 5))).toEqual({
        key: "xYearsAgo",
        params: { years: 1 }
      })
    })

    it("does not add a year when starting from the last month of a year", () => {
      expect(describe_(date(15, 0, 6), "complex", date(15, 2, 5))).toEqual({
        key: "xMonthsNext",
        params: { months: 1 }
      })
    })
  })

  // These used to be labelled by month number only, ignoring days
  describe("short spans across a month or year boundary (regressions)", () => {
    it("labels a 2-day span across a month boundary in days", () => {
      expect(describe_(date(1, 1, 5), "compact", date(30, 0, 5))).toEqual({
        key: "xDaysNextCompact",
        params: { days: 1 }
      })
    })

    it("labels 8 days into the next month in days", () => {
      expect(describe_(date(3, 1, 5), "complex", date(25, 0, 5))).toEqual({
        key: "xDaysNext",
        params: { days: 8 }
      })
    })

    it("labels 2 days into the next year in days", () => {
      expect(describe_(date(1, 0, 6), "compact", date(30, 2, 5))).toEqual({
        key: "xDaysNextCompact",
        params: { days: 2 }
      })
    })

    it("does not round 88 days up to a year", () => {
      expect(describe_(date(9, 1, 6))).toEqual({ key: "xMonthsNext", params: { months: 2 } })
    })
  })

  describe("compact formatting", () => {
    it("never uses today / tomorrow / yesterday", () => {
      expect(describe_(date(11, 1, 5), "compact")).toEqual({
        key: "xDaysNextCompact",
        params: { days: 1 }
      })
      expect(describe_(date(9, 1, 5), "compact")).toEqual({
        key: "xDaysAgoCompact",
        params: { days: 1 }
      })
    })

    it("uses the compact keys for months and years", () => {
      expect(describe_(date(10, 2, 8), "compact")).toEqual({
        key: "xYearsAndMonthsNextCompact",
        params: { years: 3, months: 1 }
      })
    })

    it("describes a zero-length span as zero days", () => {
      expect(describe_(date(10, 1, 5), "compact")).toEqual({
        key: "xDaysAgoCompact",
        params: { days: 0 }
      })
    })
  })
})

describe("wholeMonthsBetween", () => {
  it("counts complete months only", () => {
    expect(wholeMonthsBetween(date(10, 0, 5), date(10, 1, 5), frame)).toBe(1)
    expect(wholeMonthsBetween(date(10, 0, 5), date(9, 1, 5), frame)).toBe(0)
    expect(wholeMonthsBetween(date(10, 0, 5), date(10, 0, 7), frame)).toBe(6)
  })

  it("completes a month on the last day when the start day does not exist there", () => {
    // 30 Primo → Secundo has 28 days: its 28th completes the month
    expect(wholeMonthsBetween(date(30, 0, 5), date(28, 1, 5), frame)).toBe(1)
    expect(wholeMonthsBetween(date(30, 0, 5), date(27, 1, 5), frame)).toBe(0)
  })

  it("never goes negative", () => {
    expect(wholeMonthsBetween(date(5, 0, 5), date(5, 0, 5), frame)).toBe(0)
  })
})

describe("describeDuration", () => {
  const duration = (start: RPGDate, end: RPGDate) => describeDuration(start, end, frame)

  it("counts both the first and the last day", () => {
    expect(duration(date(3, 0, 5), date(3, 0, 5))).toEqual({ key: "days", days: 1 })
    expect(duration(date(3, 0, 5), date(4, 0, 5))).toEqual({ key: "days", days: 2 })
    // Across the end of Primo (30 days)
    expect(duration(date(28, 0, 5), date(2, 1, 5))).toEqual({ key: "days", days: 5 })
  })

  it("speaks in months once a whole one is covered", () => {
    expect(duration(date(1, 0, 5), date(29, 0, 5))).toEqual({ key: "days", days: 29 })
    expect(duration(date(1, 0, 5), date(30, 0, 5))).toEqual({ key: "months", months: 1 })
    expect(duration(date(20, 0, 5), date(19, 1, 5))).toEqual({ key: "months", months: 1 })
  })

  it("speaks in years, and years and months", () => {
    expect(duration(date(1, 0, 5), date(31, 2, 5))).toEqual({ key: "years", years: 1 })
    expect(duration(date(1, 0, 5), date(28, 1, 7))).toEqual({
      key: "yearsAndMonths",
      years: 2,
      months: 2
    })
  })
})

describe("shiftDate", () => {
  const shift = (from: RPGDate, amount: number, unit: DateShiftUnit, weekLength = 0) =>
    shiftDate(from, { amount, unit }, frame, weekLength)

  it("does not move the date by 0, whatever the unit", () => {
    for (const unit of ["days", "weeks", "months", "years"] as const) {
      expect(shift(date(30, 0, 5), 0, unit, 7)).toEqual(date(30, 0, 5))
    }
  })

  it("reads numeric strings from form inputs", () => {
    const typed = { day: "28", month: "1", year: "5" } as unknown as RPGDate
    expect(shiftDate(typed, { amount: "3" as unknown as number, unit: "days" }, frame)).toEqual(
      date(3, 2, 5)
    )
  })

  describe("days", () => {
    it("moves across months and years, both ways", () => {
      expect(shift(date(28, 1, 5), 3, "days")).toEqual(date(3, 2, 5))
      expect(shift(date(31, 2, 5), 1, "days")).toEqual(date(1, 0, 6))
      expect(shift(date(1, 0, 0), -1, "days")).toEqual(date(31, 2, -1))
      expect(shift(date(10, 1, 5), 89 * 2, "days")).toEqual(date(10, 1, 7))
    })

    it("moves exactly the days asked", () => {
      for (const amount of [-1000, -90, -1, 1, 29, 89, 1000, 123_456]) {
        expect(rpgDaysBetween(date(17, 2, 3), shift(date(17, 2, 3), amount, "days"), frame)).toBe(
          amount
        )
      }
    })
  })

  describe("weeks", () => {
    it("moves weeks of the calendar's length, keeping the weekday", () => {
      expect(shift(date(10, 1, 5), 2, "weeks", 7)).toEqual(date(24, 1, 5))
      expect(shift(date(10, 1, 5), -3, "weeks", 5)).toEqual(date(25, 0, 5))
      for (const amount of [-500, -1, 1, 13, 500]) {
        const to = shift(date(10, 1, 5), amount, "weeks", 6)
        expect(rpgDaysBetween(date(10, 1, 5), to, frame)).toBe(amount * 6)
        expect(weekdayOf(to, frame, 6, 2)).toBe(weekdayOf(date(10, 1, 5), frame, 6, 2))
      }
    })

    it("does not move the date without weeks", () => {
      expect(shift(date(10, 1, 5), 2, "weeks")).toEqual(date(10, 1, 5))
    })
  })

  describe("months", () => {
    it("keeps the day", () => {
      expect(shift(date(10, 0, 5), 1, "months")).toEqual(date(10, 1, 5))
      expect(shift(date(10, 0, 5), 2, "months")).toEqual(date(10, 2, 5))
      expect(shift(date(10, 2, 5), -2, "months")).toEqual(date(10, 0, 5))
    })

    it("moves across years, both ways", () => {
      expect(shift(date(10, 2, 5), 1, "months")).toEqual(date(10, 0, 6))
      expect(shift(date(10, 0, 5), -1, "months")).toEqual(date(10, 2, 4))
      // 3 months a year
      expect(shift(date(10, 1, 5), 30, "months")).toEqual(date(10, 1, 15))
      expect(shift(date(10, 1, 1), -7, "months")).toEqual(date(10, 0, -1))
    })

    it("gives the month's last day when the month is shorter", () => {
      // Secundo has 28 days
      expect(shift(date(30, 0, 5), 1, "months")).toEqual(date(28, 1, 5))
      expect(shift(date(31, 2, 5), -1, "months")).toEqual(date(28, 1, 5))
      expect(shift(date(31, 2, 5), 1, "months")).toEqual(date(30, 0, 6))
    })

    it("moves as many whole months as asked", () => {
      for (const [month, days] of [30, 28, 31].entries()) {
        for (let day = 1; day <= days; day++) {
          for (const amount of [1, 2, 5, 13, 100]) {
            const from = date(day, month, 5)
            expect(wholeMonthsBetween(from, shift(from, amount, "months"), frame)).toBe(amount)
            expect(wholeMonthsBetween(shift(from, -amount, "months"), from, frame)).toBe(amount)
          }
        }
      }
    })
  })

  describe("years", () => {
    it("keeps the month and day", () => {
      expect(shift(date(30, 0, 5), 3, "years")).toEqual(date(30, 0, 8))
      expect(shift(date(30, 0, 5), -10, "years")).toEqual(date(30, 0, -5))
    })
  })
})
