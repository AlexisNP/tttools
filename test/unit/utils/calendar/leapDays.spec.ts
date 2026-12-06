import { describe, expect, it } from "vitest"
import type { RPGDate } from "@@/models/Date"
import {
  REPEAT_CYCLE_LIMIT,
  calendarFrame,
  daysInYear,
  daysToRPGDate,
  eventDateIssues,
  eventOccurrences,
  fitDateToYear,
  isLeapYear,
  monthBounds,
  monthDays,
  previousOccurrence,
  repeatSteps,
  rpgDateToDays,
  seriesLength,
  shiftDate,
  shortestRepeatGap,
  weekdayOf,
  wholeMonthsBetween,
  yearBounds
} from "#shared/utils/calendar"
import { brief, date, event, frame, months } from "./fixtures"

describe("leap days", () => {
  // The same 3 months, with a Gregorian Secundo: 29 days every 4 years, except every 100
  // years, except every 400 years
  const leap = calendarFrame(months, [
    { month: 1, days: 1, every: 4, offset: 0 },
    { month: 1, days: -1, every: 100, offset: 0 },
    { month: 1, days: 1, every: 400, offset: 0 }
  ])

  it("lengthens a month in leap years only", () => {
    expect([0, 4, 400, -4, -400].map((year) => monthDays(1, year, leap))).toEqual([
      29, 29, 29, 29, 29
    ])
    expect([1, 3, 100, -1, -100].map((year) => monthDays(1, year, leap))).toEqual([
      28, 28, 28, 28, 28
    ])
    expect(monthDays(0, 4, leap)).toBe(30)
    expect(monthDays(3, 4, leap)).toBe(0)
  })

  it("lengthens the year, and tells leap years apart", () => {
    expect(daysInYear(4, leap)).toBe(90)
    expect(daysInYear(100, leap)).toBe(89)
    expect(isLeapYear(4, leap)).toBe(true)
    expect(isLeapYear(100, leap)).toBe(false)
    expect(isLeapYear(4, frame)).toBe(false)
    expect(leap.averageDaysPerYear).toBeCloseTo(89 + 97 / 400)
  })

  it("does not call a year leap when its rules cancel out", () => {
    const cancelling = calendarFrame(months, [
      { month: 0, days: 1, every: 2, offset: 0 },
      { month: 0, days: -1, every: 2, offset: 0 }
    ])

    expect(isLeapYear(0, cancelling)).toBe(false)
  })

  it("counts the leap days of the years before a date", () => {
    expect(rpgDateToDays(date(1, 0, 1), leap)).toBe(90)
    expect(rpgDateToDays(date(1, 0, 4), leap)).toBe(90 + 3 * 89)
    expect(rpgDateToDays(date(1, 0, -1), leap)).toBe(-89)
    expect(rpgDateToDays(date(1, 0, -4), leap)).toBe(-(90 + 3 * 89))
    // 97 leap years in 400 years
    expect(rpgDateToDays(date(1, 0, 400), leap)).toBe(400 * 89 + 97)
    expect(rpgDateToDays(date(1, 2, 4), leap)).toBe(rpgDateToDays(date(29, 1, 4), leap) + 1)
  })

  it("makes each year as long as its days, before and after year 0", () => {
    for (let year = -450; year <= 450; year++) {
      const start = rpgDateToDays(date(1, 0, year), leap)
      expect(rpgDateToDays(date(1, 0, year + 1), leap) - start).toBe(daysInYear(year, leap))
    }
  })

  it("turns day numbers back into dates, leap days included", () => {
    const leapDay = rpgDateToDays(date(29, 1, 4), leap)

    expect(daysToRPGDate(leapDay, leap)).toEqual(date(29, 1, 4))
    expect(daysToRPGDate(leapDay + 1, leap)).toEqual(date(1, 2, 4))
    expect(daysToRPGDate(rpgDateToDays(date(28, 1, 5), leap) + 1, leap)).toEqual(date(1, 2, 5))

    for (const year of [-401, -5, 0, 99, 2026, 1_000_000]) {
      const first = rpgDateToDays(date(1, 0, year), leap)
      for (let n = first - 100; n < first + 100; n++) {
        expect(rpgDateToDays(daysToRPGDate(n, leap), leap)).toBe(n)
      }
    }
  })

  it("bounds months and years by their length that year", () => {
    expect(monthBounds(1, 4, leap)[1]).toEqual(date(29, 1, 4))
    expect(monthBounds(1, 5, leap)[1]).toEqual(date(28, 1, 5))
    expect(yearBounds(4, leap)).toEqual([date(1, 0, 4), date(31, 2, 4)])
  })

  it("only accepts a leap day in leap years", () => {
    expect(eventDateIssues(date(29, 1, 4), null, leap)).toEqual([])
    expect(eventDateIssues(date(29, 1, 100), null, leap)).toEqual([
      { field: "startDate", code: "day_out_of_month" }
    ])
    expect(eventDateIssues(date(1, 1, 4), date(29, 1, 5), leap)).toEqual([
      { field: "endDate", code: "day_out_of_month" }
    ])
  })

  it("keeps weekdays running over leap days", () => {
    const leapDay = weekdayOf(date(29, 1, 4), leap, 7, 0)!

    expect(weekdayOf(date(1, 2, 4), leap, 7, 0)).toBe((leapDay + 1) % 7)
    // Years 0 and 4 are leap years
    expect(weekdayOf(date(1, 0, 5), leap, 7, 0)).toBe((2 * 90 + 3 * 89) % 7)
  })

  it("finds the shortest gap between repeats, leap days included", () => {
    // The 29th: Secundo has it in leap years only, then 29 days to the 29th of Tertio
    expect(shortestRepeatGap({ unit: "month", every: 1 }, date(29, 0, 0), leap)).toBe(29)
    expect(shortestRepeatGap({ unit: "year", every: 1 }, date(1, 0, 0), leap)).toBe(89)
    // A leap day comes back after 4 years at least (8 around year 100)
    expect(shortestRepeatGap({ unit: "year", every: 1 }, date(29, 1, 4), leap)).toBe(4 * 89 + 1)
  })

  it("refuses a yearly event lasting longer than the shortest year", () => {
    const yearly = { unit: "year" as const, every: 1 }

    expect(eventDateIssues(date(1, 0, 1), date(31, 2, 1), leap, yearly)).toEqual([])
    expect(eventDateIssues(date(1, 0, 4), date(31, 2, 4), leap, yearly)).toEqual([
      { field: "repeat", code: "longer_than_interval" }
    ])
  })

  it("fits a leap day into a year without it, on the month's last day", () => {
    expect(fitDateToYear(date(29, 1, 5), leap)).toEqual(date(28, 1, 5))
    expect(fitDateToYear(date(29, 1, 4), leap)).toEqual(date(29, 1, 4))
    expect(fitDateToYear({ day: "30", month: "1", year: "4" } as unknown as RPGDate, leap)).toEqual(
      date(29, 1, 4)
    )
  })

  it("completes a month on a leap day's anniversary at the end of a shorter month", () => {
    expect(wholeMonthsBetween(date(29, 1, 4), date(28, 1, 5), leap)).toBe(3)
    expect(wholeMonthsBetween(date(29, 1, 4), date(27, 1, 5), leap)).toBe(2)
  })
})

describe("leap days in repeats", () => {
  // Gregorian Secundo: 29 days every 4 years, except every 100 years, except every 400 years
  const leap = calendarFrame(months, [
    { month: 1, days: 1, every: 4, offset: 0 },
    { month: 1, days: -1, every: 100, offset: 0 },
    { month: 1, days: 1, every: 400, offset: 0 }
  ])
  const leapDay = event(date(29, 1, 4), { unit: "year", every: 1 })

  it("repeats a leap day in leap years only, numbering only those", () => {
    expect(brief(eventOccurrences(leapDay, date(1, 0, 0), date(31, 2, 13), leap))).toEqual([
      "0:29/1/4",
      "1:29/1/8",
      "2:29/1/12"
    ])
    // Year 100 is not a leap year: 24 leap years from 4 to 96, then 104
    expect(brief(eventOccurrences(leapDay, date(1, 0, 96), date(31, 2, 105), leap))).toEqual([
      "23:29/1/96",
      "24:29/1/104"
    ])
  })

  it("finds the leap day before a date, and counts them up to an end date", () => {
    expect(previousOccurrence(leapDay, date(1, 0, 103), leap)?.startDate).toEqual(date(29, 1, 96))
    // 4, 8… 120 is 30 years, without 100
    expect(
      seriesLength({ ...leapDay, repeat: { unit: "year", every: 1, until: date(1, 0, 121) } }, leap)
    ).toBe(29)
  })

  it("keeps a leap day for the leap years a monthly repeat lands on", () => {
    const monthly = event(date(29, 0, 0), { unit: "month", every: 1 })

    expect(brief(eventOccurrences(monthly, date(1, 0, 0), date(31, 2, 1), leap))).toEqual([
      "0:29/0/0",
      "1:29/1/0",
      "2:29/2/0",
      "3:29/0/1",
      "4:29/2/1"
    ])
  })

  it("numbers far-away occurrences like a walk from the start would", () => {
    const monthly = event(date(29, 0, 0), { unit: "month", every: 5 })
    const [found] = eventOccurrences(monthly, date(1, 0, 2026), null, leap, 1)

    // Walk every step up to the one found, counting those on a 29th that exists
    let walked = 0
    for (let rank = 0; rank < 2026 * 3 + found!.startDate.month; rank += 5) {
      if (monthDays(rank % 3, Math.floor(rank / 3), leap) >= 29) walked++
    }
    expect(found!.index).toBe(walked)
    expect(found!.startDate.year).toBe(2026)
  })

  it("counts steps one by one when the leap cycle is too long to work out", () => {
    const oddRules = calendarFrame(months, [
      { month: 1, days: 1, every: 9973, offset: 0 },
      { month: 1, days: 1, every: 9967, offset: 1 }
    ])
    const steps = repeatSteps(date(29, 1, 0), "year", 1, oddRules)!
    expect(steps.cycle).toBeGreaterThan(REPEAT_CYCLE_LIMIT)

    const leapDays = event(date(29, 1, 0), { unit: "year", every: 1 })
    expect(brief(eventOccurrences(leapDays, date(1, 0, 0), date(1, 0, 20000), oddRules))).toEqual([
      "0:29/1/0",
      "1:29/1/1",
      "2:29/1/9968",
      "3:29/1/9973",
      "4:29/1/19935",
      "5:29/1/19946"
    ])
    // Asking again, from earlier on, numbers them the same
    expect(previousOccurrence(leapDays, date(1, 0, 9970), oddRules)?.index).toBe(2)
  })

  it("moves to a leap day's month's last day in years without it", () => {
    const shift = (from: RPGDate, amount: number, unit: "days" | "months" | "years") =>
      shiftDate(from, { amount, unit }, leap)

    expect(shift(date(28, 1, 4), 1, "days")).toEqual(date(29, 1, 4))
    expect(shift(date(28, 1, 5), 1, "days")).toEqual(date(1, 2, 5))
    expect(shift(date(29, 1, 4), 1, "years")).toEqual(date(28, 1, 5))
    expect(shift(date(29, 1, 4), 4, "years")).toEqual(date(29, 1, 8))
    expect(shift(date(29, 1, 96), 4, "years")).toEqual(date(28, 1, 100))
    expect(shift(date(29, 1, 4), 3, "months")).toEqual(date(28, 1, 5))
    expect(shift(date(29, 1, 4), 12, "months")).toEqual(date(29, 1, 8))
  })
})
