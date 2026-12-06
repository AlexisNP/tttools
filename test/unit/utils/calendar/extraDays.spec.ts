import { describe, expect, it } from "vitest"
import {
  calendarFrame,
  daysToRPGDate,
  describeDuration,
  describeRelativeDate,
  eventDateIssues,
  eventOccurrences,
  fitDateToYear,
  monthBounds,
  nextOccurrence,
  repeatSteps,
  rpgDateToDays,
  shiftDate,
  shortestRepeatGap,
  stepMonth,
  weekdayOf,
  weekDaysToDate,
  weekDaysToRPGDate,
  weekStartFromToday,
  wholeMonthsBetween,
  yearBounds
} from "#shared/utils/calendar"
import { brief, date, event } from "./fixtures"

describe("extra days", () => {
  // Primo, Mid-winter (no days, but 1 outside the week every 4 years from year 2), Secundo,
  // the Feast (2 days in the week), Tertio: 91 days, 92 in leap years
  const extra = calendarFrame(
    [
      { name: "Primo", days: 30, position: 0 },
      { name: "Mid-winter", days: 0, position: 1, kind: "extra", inWeek: false },
      { name: "Secundo", days: 28, position: 2 },
      { name: "Feast", days: 2, position: 3, kind: "extra" },
      { name: "Tertio", days: 31, position: 4 }
    ],
    [{ month: 1, days: 1, every: 4, offset: 2 }]
  )

  it("counts regular months apart from extra days", () => {
    expect(extra.regularMonthsPerYear).toBe(3)
    expect(extra.regularMonthsBefore).toEqual([0, 1, 1, 2, 2])
    expect(extra.inWeek).toEqual([true, false, true, true, true])
    expect(extra.baseDaysPerYear).toBe(91)
    expect(extra.baseWeekDaysPerYear).toBe(91)
  })

  it("passes over extra days with no days that year", () => {
    expect(daysToRPGDate(30, extra)).toEqual(date(1, 2, 0))
    expect(daysToRPGDate(rpgDateToDays(date(30, 0, 2), extra) + 1, extra)).toEqual(date(1, 1, 2))
    expect(daysToRPGDate(rpgDateToDays(date(1, 1, 2), extra) + 1, extra)).toEqual(date(1, 2, 2))
    expect(rpgDateToDays(date(1, 0, 3), extra)).toBe(91 * 3 + 1)

    for (let n = -200; n < 400; n++) {
      expect(rpgDateToDays(daysToRPGDate(n, extra), extra)).toBe(n)
    }
  })

  it("fits a date in extra days missing from its year into the next month", () => {
    expect(fitDateToYear(date(1, 1, 3), extra)).toEqual(date(1, 2, 3))
    expect(fitDateToYear(date(1, 1, 2), extra)).toEqual(date(1, 1, 2))
    // No month after it that year: the last one
    const endingWithLeapDay = calendarFrame(
      [
        { name: "Primo", days: 30, position: 0 },
        { name: "Year's end", days: 0, position: 1, kind: "extra" }
      ],
      [{ month: 1, days: 1, every: 4, offset: 0 }]
    )
    expect(fitDateToYear(date(1, 1, 1), endingWithLeapDay)).toEqual(date(1, 0, 1))
  })

  it("bounds an empty block with a last day before its first", () => {
    expect(monthBounds(1, 0, extra)).toEqual([date(1, 1, 0), date(0, 1, 0)])
    expect(monthBounds(1, 2, extra)).toEqual([date(1, 1, 2), date(1, 1, 2)])
  })

  it("ends a year on its last day when it ends with an empty block", () => {
    const endingWithLeapDay = calendarFrame(
      [
        { name: "Primo", days: 30, position: 0 },
        { name: "Year's end", days: 0, position: 1, kind: "extra" }
      ],
      [{ month: 1, days: 1, every: 4, offset: 0 }]
    )

    expect(yearBounds(1, endingWithLeapDay)).toEqual([date(1, 0, 1), date(30, 0, 1)])
    expect(yearBounds(1, endingWithLeapDay, 4)[1]).toEqual(date(1, 1, 4))
  })

  it("only accepts days a block has that year", () => {
    expect(eventDateIssues(date(1, 1, 2), null, extra)).toEqual([])
    expect(eventDateIssues(date(1, 1, 0), null, extra)).toEqual([
      { field: "startDate", code: "day_out_of_month" }
    ])
    expect(eventDateIssues(date(3, 3, 0), null, extra)).toEqual([
      { field: "startDate", code: "day_out_of_month" }
    ])
  })

  describe("weeks", () => {
    it("gives no weekday to days outside the week, and carries the week on after them", () => {
      expect(weekdayOf(date(1, 1, 2), extra, 7, 0)).toBeNull()
      expect(weekdayOf(date(30, 0, 2), extra, 7, 0)).toBe((91 * 2 + 29) % 7)
      expect(weekdayOf(date(1, 2, 2), extra, 7, 0)).toBe((91 * 2 + 30) % 7)
      // Year 3 starts 3 × 91 days in the week after year 0
      expect(weekdayOf(date(1, 0, 3), extra, 7, 0)).toBe((91 * 3) % 7)
    })

    it("gives weekdays to extra days in the week", () => {
      expect(weekdayOf(date(1, 3, 0), extra, 7, 0)).toBe(58 % 7)
      expect(weekdayOf(date(1, 4, 0), extra, 7, 0)).toBe(60 % 7)
    })

    it("puts the next day in the week on the chosen weekday when today is outside the week", () => {
      const weekStart = weekStartFromToday(date(1, 1, 2), 3, extra, 7)

      expect(weekdayOf(date(1, 2, 2), extra, 7, weekStart)).toBe(3)
    })
  })

  describe("repeats", () => {
    it("steps over extra days between monthly repeats", () => {
      // Primo → Secundo is 30 days, 31 through Mid-winter; Secundo → Tertio, 28 + 2 Feast days
      expect(shortestRepeatGap({ unit: "month", every: 1 }, date(1, 0, 0), extra)).toBe(30)
    })

    it("brings yearly extra days back in the years that have them", () => {
      expect(shortestRepeatGap({ unit: "year", every: 1 }, date(1, 1, 2), extra)).toBe(4 * 91 + 1)
      expect(shortestRepeatGap({ unit: "year", every: 1 }, date(1, 3, 0), extra)).toBe(91)
    })

    it("refuses monthly repeats from extra days", () => {
      expect(eventDateIssues(date(1, 3, 0), null, extra, { unit: "month", every: 1 })).toEqual([
        { field: "repeat", code: "monthly_on_extra_days" }
      ])
      expect(eventDateIssues(date(1, 3, 0), null, extra, { unit: "year", every: 1 })).toEqual([])
      expect(shortestRepeatGap({ unit: "month", every: 1 }, date(1, 3, 0), extra)).toBe(Infinity)
    })
  })

  describe("month counts", () => {
    it("skips extra days between regular months", () => {
      expect(wholeMonthsBetween(date(15, 0, 2), date(15, 2, 2), extra)).toBe(1)
      expect(wholeMonthsBetween(date(15, 0, 2), date(14, 2, 2), extra)).toBe(0)
      expect(wholeMonthsBetween(date(15, 0, 2), date(15, 0, 3), extra)).toBe(3)
    })

    it("places extra days after the end of the previous regular month", () => {
      expect(wholeMonthsBetween(date(15, 0, 2), date(1, 1, 2), extra)).toBe(0)
      expect(wholeMonthsBetween(date(15, 0, 0), date(1, 3, 0), extra)).toBe(1)
      expect(wholeMonthsBetween(date(1, 1, 2), date(10, 2, 2), extra)).toBe(0)
      expect(wholeMonthsBetween(date(1, 1, 2), date(28, 2, 2), extra)).toBe(1)
      expect(wholeMonthsBetween(date(1, 1, 2), date(1, 4, 2), extra)).toBe(1)
      expect(wholeMonthsBetween(date(1, 1, 2), date(1, 1, 6), extra)).toBe(12)
    })

    it("describes distances and durations in regular months", () => {
      expect(describeRelativeDate(date(15, 0, 0), date(15, 4, 0), extra)).toEqual({
        key: "xMonthsNext",
        params: { months: 2 }
      })
      expect(describeRelativeDate(date(15, 0, 1), date(15, 0, 0), extra)).toEqual({
        key: "xYearsAgo",
        params: { years: 1 }
      })
      expect(describeDuration(date(1, 0, 2), date(31, 4, 2), extra)).toEqual({
        key: "years",
        years: 1
      })
      expect(describeDuration(date(1, 3, 0), date(2, 3, 0), extra)).toEqual({
        key: "days",
        days: 2
      })
    })
  })
})

describe("extra days in repeats", () => {
  // Primo, Mid-winter (1 day every 4 years from year 2), Secundo, the Feast (2 days), Tertio
  const extra = calendarFrame(
    [
      { name: "Primo", days: 30, position: 0 },
      { name: "Mid-winter", days: 0, position: 1, kind: "extra", inWeek: false },
      { name: "Secundo", days: 28, position: 2 },
      { name: "Feast", days: 2, position: 3, kind: "extra" },
      { name: "Tertio", days: 31, position: 4 }
    ],
    [{ month: 1, days: 1, every: 4, offset: 2 }]
  )

  it("steps over extra days when repeating monthly", () => {
    const monthly = event(date(1, 0, 0), { unit: "month", every: 1 })

    expect(brief(eventOccurrences(monthly, date(1, 0, 2), date(31, 4, 2), extra))).toEqual([
      "6:1/0/2",
      "7:1/2/2",
      "8:1/4/2"
    ])
  })

  it("repeats extra days yearly, in the years they have that day", () => {
    const midwinter = event(date(1, 1, 2), { unit: "year", every: 1 })
    const feast = event(date(2, 3, 0), { unit: "year", every: 1 })

    expect(brief(eventOccurrences(midwinter, date(1, 0, 0), date(31, 4, 10), extra))).toEqual([
      "0:1/1/2",
      "1:1/1/6",
      "2:1/1/10"
    ])
    expect(brief(eventOccurrences(feast, date(1, 0, 1), date(31, 4, 2), extra))).toEqual([
      "1:2/3/1",
      "2:2/3/2"
    ])
  })

  it("does not repeat extra days monthly (refused when saving): the event stays alone", () => {
    const monthly = event(date(1, 3, 0), { unit: "month", every: 1 })

    expect(brief(eventOccurrences(monthly, date(1, 0, 0), date(31, 4, 5), extra))).toEqual([
      "0:1/3/0"
    ])
    expect(nextOccurrence(monthly, date(1, 0, 1), extra)).toBeNull()
  })

  it("starts monthly steps on the next regular month after extra days", () => {
    const steps = repeatSteps(date(1, 0, 0), "month", 1, extra)!
    // From Mid-winter of year 2, the next step is Secundo (rank 7)
    const from = steps.stepBefore(date(1, 1, 2))

    expect(steps.dateOf(from)).toEqual(date(1, 2, 2))
    expect(rpgDateToDays(steps.dateOf(from - 1)!, extra)).toBeLessThan(
      rpgDateToDays(date(1, 1, 2), extra)
    )
  })

  describe("relative math", () => {
    it("counts extra days among days", () => {
      expect(shiftDate(date(30, 0, 2), { amount: 1, unit: "days" }, extra)).toEqual(date(1, 1, 2))
      expect(shiftDate(date(30, 0, 2), { amount: 2, unit: "days" }, extra)).toEqual(date(1, 2, 2))
      // No Mid-winter in year 0
      expect(shiftDate(date(30, 0, 0), { amount: 1, unit: "days" }, extra)).toEqual(date(1, 2, 0))
    })

    it("counts weeks over days in the week only, keeping the weekday", () => {
      // 29 and 30 Primo, then 1 to 5 Secundo: the Mid-winter day is passed over
      expect(shiftDate(date(28, 0, 2), { amount: 1, unit: "weeks" }, extra, 7)).toEqual(
        date(5, 2, 2)
      )
      expect(shiftDate(date(5, 2, 2), { amount: -1, unit: "weeks" }, extra, 7)).toEqual(
        date(28, 0, 2)
      )
      // The Feast days are in the week: they count
      expect(shiftDate(date(25, 2, 0), { amount: 1, unit: "weeks" }, extra, 7)).toEqual(
        date(2, 4, 0)
      )
      for (const from of [date(28, 0, 2), date(1, 3, 1), date(31, 4, -3)]) {
        for (const amount of [-300, -1, 1, 4, 52, 300]) {
          const to = shiftDate(from, { amount, unit: "weeks" }, extra, 7)
          expect(weekdayOf(to, extra, 7, 3)).toBe(weekdayOf(from, extra, 7, 3))
        }
      }
    })

    it("counts weeks from the next day in the week when outside it", () => {
      expect(shiftDate(date(1, 1, 2), { amount: 1, unit: "weeks" }, extra, 7)).toEqual(
        date(8, 2, 2)
      )
    })

    it("passes over extra days between months, and lands extra days on a month's last day", () => {
      expect(shiftDate(date(15, 0, 2), { amount: 1, unit: "months" }, extra)).toEqual(
        date(15, 2, 2)
      )
      // The Feast counts as the end of Secundo
      expect(shiftDate(date(1, 3, 0), { amount: 1, unit: "months" }, extra)).toEqual(date(31, 4, 0))
      expect(shiftDate(date(1, 3, 0), { amount: -1, unit: "months" }, extra)).toEqual(
        date(30, 0, 0)
      )
      // The Mid-winter day counts as the end of Primo
      expect(shiftDate(date(1, 1, 2), { amount: 1, unit: "months" }, extra)).toEqual(date(28, 2, 2))
      for (const amount of [1, 2, 3, 7]) {
        const to = shiftDate(date(2, 3, 0), { amount, unit: "months" }, extra)
        expect(wholeMonthsBetween(date(2, 3, 0), to, extra)).toBe(amount)
      }
    })

    it("moves extra days to the next month with days in years without them", () => {
      expect(shiftDate(date(1, 1, 2), { amount: 1, unit: "years" }, extra)).toEqual(date(1, 2, 3))
      expect(shiftDate(date(1, 1, 2), { amount: 4, unit: "years" }, extra)).toEqual(date(1, 1, 6))
      expect(shiftDate(date(2, 3, 0), { amount: 3, unit: "years" }, extra)).toEqual(date(2, 3, 3))
    })
  })

  it("steps through extra days like months, passing over those missing that year", () => {
    expect(stepMonth(date(15, 0, 2), 1, extra)).toEqual(date(1, 1, 2))
    expect(stepMonth(date(15, 0, 3), 1, extra)).toEqual(date(15, 2, 3))
    expect(stepMonth(date(15, 2, 3), 1, extra)).toEqual(date(2, 3, 3))
    expect(stepMonth(date(15, 2, 3), -1, extra)).toEqual(date(15, 0, 3))
  })

  it("finds days in the week from their count, passing over days outside it", () => {
    for (let n = -400; n < 400; n++) {
      const found = weekDaysToRPGDate(n, extra)
      expect(weekdayOf(found, extra, 7, 0)).not.toBeNull()
      expect(weekDaysToDate(found, extra)).toBe(n)
    }
  })
})
