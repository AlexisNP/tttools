import { describe, expect, it } from "vitest"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import type { Era } from "@@/models/Era"
import {
  calendarFrame,
  compareRPGDates,
  daysInYear,
  daysToRPGDate,
  describeDuration,
  describeRelativeDate,
  eventDateIssues,
  fitDateToYear,
  frameEraCalendar,
  isLeapYear,
  isRemovedDate,
  isRPGDateInSpan,
  isSameRPGDate,
  monthBounds,
  monthDays,
  nextMonthIndex,
  previousMonthIndex,
  rpgDateToDays,
  rpgDaysBetween,
  rpgSpanInDays,
  rpgSpansOverlap,
  shortestRepeatGap,
  weekdayOf,
  weekStartFromToday,
  wholeMonthsBetween,
  sortMonths,
  yearBounds
} from "#shared/utils/calendarDate"

// A 3-month year with unequal months: 30 + 28 + 31 = 89 days
const months: CalendarMonth[] = [
  { name: "Primo", days: 30, position: 0 },
  { name: "Secundo", days: 28, position: 1 },
  { name: "Tertio", days: 31, position: 2 }
]
const frame = calendarFrame(months)
const date = (day: number, month: number, year: number): RPGDate => ({ day, month, year })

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

describe("rpgDateToDays", () => {
  it("counts from day 1 of the first month of year 0", () => {
    expect(rpgDateToDays(date(1, 0, 0), frame)).toBe(0)
    expect(rpgDateToDays(date(30, 0, 0), frame)).toBe(29)
  })

  it("adds only the months before the date's month", () => {
    expect(rpgDateToDays(date(1, 1, 0), frame)).toBe(30)
    expect(rpgDateToDays(date(1, 2, 0), frame)).toBe(58)
    expect(rpgDateToDays(date(31, 2, 0), frame)).toBe(88)
  })

  it("adds whole years, including negative ones", () => {
    expect(rpgDateToDays(date(1, 0, 1), frame)).toBe(89)
    expect(rpgDateToDays(date(1, 0, -1), frame)).toBe(-89)
    expect(rpgDateToDays(date(31, 2, -1), frame)).toBe(-1)
  })

  it("does not depend on how positions are numbered", () => {
    const oneBased = months.map((m, i) => ({ ...m, position: i + 1 }))
    const sparse = months.map((m, i) => ({ ...m, position: (i + 1) * 10 }))

    for (const d of [date(1, 1, 0), date(15, 2, 3), date(28, 1, -2)]) {
      expect(rpgDateToDays(d, calendarFrame(oneBased))).toBe(rpgDateToDays(d, frame))
      expect(rpgDateToDays(d, calendarFrame(sparse))).toBe(rpgDateToDays(d, frame))
    }
  })

  it("accepts numeric strings coming from form inputs", () => {
    const fromInput = { day: "1", month: "1", year: "2" } as unknown as RPGDate

    expect(rpgDateToDays(fromInput, frame)).toBe(rpgDateToDays(date(1, 1, 2), frame))
  })
})

describe("rpgDaysBetween", () => {
  it("is positive towards the future and negative towards the past", () => {
    expect(rpgDaysBetween(date(1, 0, 0), date(1, 1, 0), frame)).toBe(30)
    expect(rpgDaysBetween(date(1, 1, 0), date(1, 0, 0), frame)).toBe(-30)
  })

  it("crosses year boundaries", () => {
    expect(rpgDaysBetween(date(31, 2, 0), date(1, 0, 1), frame)).toBe(1)
    expect(rpgDaysBetween(date(1, 0, -1), date(1, 0, 1), frame)).toBe(178)
  })
})

describe("isSameRPGDate", () => {
  it("compares dates", () => {
    expect(isSameRPGDate(date(5, 1, 3), date(5, 1, 3), frame)).toBe(true)
    expect(isSameRPGDate(date(5, 1, 3), date(6, 1, 3), frame)).toBe(false)
    expect(isSameRPGDate(date(5, 1, 3), date(5, 1, 4), frame)).toBe(false)
  })

  it("is false when a date is missing, like an event without end date", () => {
    expect(isSameRPGDate(date(5, 1, 3), null, frame)).toBe(false)
    expect(isSameRPGDate(undefined, date(5, 1, 3), frame)).toBe(false)
  })

  it("treats a numeric string year as the same date", () => {
    const fromInput = { day: 5, month: 1, year: "3" } as unknown as RPGDate

    expect(isSameRPGDate(fromInput, date(5, 1, 3), frame)).toBe(true)
  })
})

describe("compareRPGDates", () => {
  const dates = [date(1, 0, 2), date(5, 2, -1), date(3, 1, 2), date(1, 1, 2)]

  it("sorts oldest first with 'desc' (the default)", () => {
    expect(dates.toSorted((a, b) => compareRPGDates(a, b))).toEqual([
      date(5, 2, -1),
      date(1, 0, 2),
      date(1, 1, 2),
      date(3, 1, 2)
    ])
  })

  it("sorts newest first with 'asc'", () => {
    expect(dates.toSorted((a, b) => compareRPGDates(a, b, "asc"))[0]).toEqual(date(3, 1, 2))
  })

  it("returns 0 for identical dates", () => {
    expect(compareRPGDates(date(1, 1, 1), date(1, 1, 1))).toBe(0)
  })

  it("puts missing dates last in 'desc' and first in 'asc'", () => {
    expect(compareRPGDates(date(1, 1, 1), undefined)).toBe(-1)
    expect(compareRPGDates(undefined, date(1, 1, 1))).toBe(1)
    expect(compareRPGDates(date(1, 1, 1), null, "asc")).toBe(1)
  })
})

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

describe("monthBounds / yearBounds", () => {
  it("gives the first and last day of a month", () => {
    expect(monthBounds(1, 5, frame)).toEqual([date(1, 1, 5), date(28, 1, 5)])
  })

  it("gives the first and last day of a year, or of several", () => {
    expect(yearBounds(5, frame)).toEqual([date(1, 0, 5), date(31, 2, 5)])
    expect(yearBounds(5, frame, 15)).toEqual([date(1, 0, 5), date(31, 2, 15)])
  })
})

describe("spans", () => {
  it("counts a missing end, or an end before the start, as a one-day span", () => {
    const start = rpgDateToDays(date(10, 1, 5), frame)

    expect(rpgSpanInDays(date(10, 1, 5), undefined, frame)).toEqual([start, start])
    expect(rpgSpanInDays(date(10, 1, 5), date(2, 1, 5), frame)).toEqual([start, start])
  })

  it("tells whether a date is within a span, ends included", () => {
    const [start, end] = [date(25, 0, 5), date(2, 2, 5)]

    expect(isRPGDateInSpan(date(25, 0, 5), start, end, frame)).toBe(true)
    expect(isRPGDateInSpan(date(14, 1, 5), start, end, frame)).toBe(true)
    expect(isRPGDateInSpan(date(2, 2, 5), start, end, frame)).toBe(true)
    expect(isRPGDateInSpan(date(24, 0, 5), start, end, frame)).toBe(false)
    expect(isRPGDateInSpan(date(3, 2, 5), start, end, frame)).toBe(false)
  })

  it("follows spans across years", () => {
    expect(isRPGDateInSpan(date(1, 0, 6), date(20, 2, 5), date(5, 0, 6), frame)).toBe(true)
  })

  it("detects overlapping periods", () => {
    const secundo = monthBounds(1, 5, frame)

    // starts before, ends after: covers the whole month
    expect(rpgSpansOverlap([date(25, 0, 5), date(2, 2, 5)], secundo, frame)).toBe(true)
    // ends on the first day of the month
    expect(rpgSpansOverlap([date(20, 0, 5), date(1, 1, 5)], secundo, frame)).toBe(true)
    // one-day event inside
    expect(rpgSpansOverlap([date(10, 1, 5), undefined], secundo, frame)).toBe(true)
    // entirely before / after
    expect(rpgSpansOverlap([date(1, 0, 5), date(30, 0, 5)], secundo, frame)).toBe(false)
    expect(rpgSpansOverlap([date(1, 2, 5), undefined], secundo, frame)).toBe(false)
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

describe("eventDateIssues", () => {
  it("accepts valid dates, with or without an end", () => {
    expect(eventDateIssues(date(28, 1, 5), null, frame)).toEqual([])
    expect(eventDateIssues(date(30, 0, 5), date(31, 2, 5), frame)).toEqual([])
    expect(eventDateIssues(date(5, 1, 5), date(5, 1, 5), frame)).toEqual([])
  })

  it("rejects a day past the end of its month", () => {
    expect(eventDateIssues(date(29, 1, 5), null, frame)).toEqual([
      { field: "startDate", code: "day_out_of_month" }
    ])
    expect(eventDateIssues(date(1, 0, 5), date(31, 0, 5), frame)).toEqual([
      { field: "endDate", code: "day_out_of_month" }
    ])
  })

  it("rejects a month that does not exist in the year", () => {
    expect(eventDateIssues(date(1, 3, 5), null, frame)).toEqual([
      { field: "startDate", code: "month_out_of_year" }
    ])
    expect(eventDateIssues(date(1, -1, 5), null, frame)).toEqual([
      { field: "startDate", code: "month_out_of_year" }
    ])
  })

  it("rejects an end before the start", () => {
    expect(eventDateIssues(date(10, 1, 5), date(9, 1, 5), frame)).toEqual([
      { field: "endDate", code: "before_start" }
    ])
    expect(eventDateIssues(date(1, 0, 6), date(31, 2, 5), frame)).toEqual([
      { field: "endDate", code: "before_start" }
    ])
  })

  it("checks the repeat's end date like the others, and not before the start", () => {
    const repeat = (until: RPGDate) => ({ unit: "month" as const, every: 1, until })

    expect(eventDateIssues(date(1, 0, 5), null, frame, repeat(date(1, 0, 9)))).toEqual([])
    expect(eventDateIssues(date(1, 0, 5), null, frame, repeat(date(29, 1, 9)))).toEqual([
      { field: "repeatUntil", code: "day_out_of_month" }
    ])
    expect(eventDateIssues(date(1, 0, 5), null, frame, repeat(date(30, 2, 4)))).toEqual([
      { field: "repeatUntil", code: "before_start" }
    ])
  })

  it("rejects occurrences lasting longer than the gap to the next one", () => {
    const monthly = { unit: "month" as const, every: 1 }

    // From the 1st, the shortest month is 28 days: a 28-day event fits, 29 days overlap
    expect(eventDateIssues(date(1, 0, 5), date(28, 0, 5), frame, monthly)).toEqual([])
    expect(eventDateIssues(date(1, 0, 5), date(29, 0, 5), frame, monthly)).toEqual([
      { field: "repeat", code: "longer_than_interval" }
    ])
    expect(eventDateIssues(date(1, 0, 5), date(3, 0, 5), frame, { unit: "day", every: 2 })).toEqual(
      [{ field: "repeat", code: "longer_than_interval" }]
    )
    // A single-day event always fits
    expect(eventDateIssues(date(1, 0, 5), null, frame, { unit: "day", every: 1 })).toEqual([])
  })

  it("reports problems on both dates", () => {
    expect(eventDateIssues(date(31, 1, 5), date(1, 7, 5), frame)).toEqual([
      { field: "startDate", code: "day_out_of_month" },
      { field: "endDate", code: "month_out_of_year" }
    ])
  })
})

describe("shortestRepeatGap", () => {
  it("counts days and years directly", () => {
    expect(shortestRepeatGap({ unit: "day", every: 3 }, date(1, 0, 0), frame)).toBe(3)
    expect(shortestRepeatGap({ unit: "year", every: 2 }, date(1, 0, 0), frame)).toBe(178)
  })

  it("takes the shortest run of months between two occurrences", () => {
    expect(shortestRepeatGap({ unit: "month", every: 1 }, date(1, 0, 0), frame)).toBe(28)
    // Primo + Secundo = 58, Secundo + Tertio = 59, Tertio + Primo = 61
    expect(shortestRepeatGap({ unit: "month", every: 2 }, date(1, 0, 0), frame)).toBe(58)
    // A year (89) and one more month
    expect(shortestRepeatGap({ unit: "month", every: 4 }, date(1, 0, 0), frame)).toBe(117)
  })

  it("lengthens the gap over months skipped for being too short", () => {
    // The 30th: Secundo (28 days) is skipped, Tertio → Primo is 31 days
    expect(shortestRepeatGap({ unit: "month", every: 1 }, date(30, 0, 0), frame)).toBe(31)
    // The 31st only exists in Tertio: once a year
    expect(shortestRepeatGap({ unit: "month", every: 1 }, date(31, 2, 0), frame)).toBe(89)
  })
})

describe("daysToRPGDate", () => {
  it("is the inverse of rpgDateToDays, before and after year 0", () => {
    for (const d of [
      date(1, 0, 0),
      date(30, 0, 5),
      date(1, 1, 5),
      date(28, 1, 5),
      date(31, 2, 5),
      date(1, 0, -1),
      date(31, 2, -1),
      date(15, 1, -350)
    ]) {
      expect(daysToRPGDate(rpgDateToDays(d, frame), frame)).toEqual(d)
    }
  })

  it("counts from day 1 of year 0", () => {
    expect(daysToRPGDate(0, frame)).toEqual(date(1, 0, 0))
    expect(daysToRPGDate(-1, frame)).toEqual(date(31, 2, -1))
    expect(daysToRPGDate(30, frame)).toEqual(date(1, 1, 0))
  })
})

describe("weekdayOf", () => {
  it("starts year 0 on the start weekday", () => {
    expect(weekdayOf(date(1, 0, 0), frame, 7, 0)).toBe(0)
    expect(weekdayOf(date(1, 0, 0), frame, 7, 3)).toBe(3)
  })

  it("moves one weekday per day and wraps at the end of the week", () => {
    expect(weekdayOf(date(2, 0, 0), frame, 7, 0)).toBe(1)
    expect(weekdayOf(date(7, 0, 0), frame, 7, 0)).toBe(6)
    expect(weekdayOf(date(8, 0, 0), frame, 7, 0)).toBe(0)
    expect(weekdayOf(date(5, 0, 0), frame, 7, 4)).toBe(1)
  })

  it("runs on across months and years, even when they are not whole weeks", () => {
    // 30 days in Primo: 1 Secundo is day 30 of the year
    expect(weekdayOf(date(1, 1, 0), frame, 7, 0)).toBe(2)
    expect(weekdayOf(date(30, 0, 0), frame, 7, 0)).toBe(1)
    // 89 days per year: year 1 starts 89 days later
    expect(weekdayOf(date(1, 0, 1), frame, 7, 0)).toBe(5)
    expect(weekdayOf(date(31, 2, 0), frame, 7, 0)).toBe(4)
    expect(weekdayOf(date(1, 0, 3209), frame, 10, 0)).toBe((3209 * 89) % 10)
  })

  it("counts backwards before year 0", () => {
    expect(weekdayOf(date(31, 2, -1), frame, 7, 0)).toBe(6)
    expect(weekdayOf(date(1, 0, -1), frame, 7, 0)).toBe(2)
    expect(weekdayOf(date(31, 2, -1), frame, 7, 2)).toBe(1)
    // Day -31106: -31110 is a whole number of 5-day weeks
    expect(weekdayOf(date(15, 1, -350), frame, 5, 0)).toBe(4)
  })

  it("gives consecutive weekdays to consecutive days across a year change", () => {
    const lastOfYear = weekdayOf(date(31, 2, -1), frame, 10, 6)
    const firstOfYear = weekdayOf(date(1, 0, 0), frame, 10, 6)

    expect(firstOfYear).toBe((lastOfYear! + 1) % 10)
  })
})

describe("weekStartFromToday", () => {
  it("is the start weekday that puts today on the chosen weekday", () => {
    for (const today of [date(1, 0, 0), date(17, 1, 5), date(31, 2, -1), date(23, 2, 3209)]) {
      for (const weekLength of [2, 7, 10]) {
        for (let todayWeekday = 0; todayWeekday < weekLength; todayWeekday++) {
          const weekStart = weekStartFromToday(today, todayWeekday, frame, weekLength)

          expect(weekStart).toBeGreaterThanOrEqual(0)
          expect(weekStart).toBeLessThan(weekLength)
          expect(weekdayOf(today, frame, weekLength, weekStart)).toBe(todayWeekday)
        }
      }
    }
  })

  it("is the chosen weekday when today is the first day of year 0", () => {
    expect(weekStartFromToday(date(1, 0, 0), 4, frame, 7)).toBe(4)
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

describe("eras ending their year early", () => {
  // An era ends on 12 Secundo, year 5, and the year with it: the 16 days left of Secundo and
  // the 31 of Tertio never happen (47 days). Year 6 follows straight on.
  const kings: Era = {
    name: "Âge des Rois",
    acronym: "AR",
    start: date(1, 0, 0),
    end: date(12, 1, 5),
    resetYears: true,
    endsYear: true
  }
  const ruin: Era = {
    name: "Ère de la Ruine",
    acronym: "ER",
    start: date(1, 0, 6),
    resetYears: false,
    endsYear: false
  }
  const cut = calendarFrame(months, [], [kings, ruin])

  it("keeps its eras and the years they cut", () => {
    expect(cut.eras).toEqual([kings, ruin])
    expect([...cut.cuts.entries()]).toEqual([[5, { end: date(12, 1, 5), days: 47, weekDays: 47 }]])
    expect(calendarFrame(months, [], [ruin]).cuts.size).toBe(0)
    expect(calendarFrame(months, [], [{ ...kings, endsYear: false }]).cuts.size).toBe(0)
  })

  it("ends the month with the era, and empties the months after it", () => {
    expect(monthDays(0, 5, cut)).toBe(30)
    expect(monthDays(1, 5, cut)).toBe(12)
    expect(monthDays(2, 5, cut)).toBe(0)
    expect(monthDays(1, 4, cut)).toBe(28)
    expect(monthDays(2, 6, cut)).toBe(31)
  })

  it("shortens the year, without making it a leap year", () => {
    expect(daysInYear(5, cut)).toBe(42)
    expect(daysInYear(4, cut)).toBe(89)
    expect(isLeapYear(5, cut)).toBe(false)
  })

  it("tells the days the era removes", () => {
    expect(isRemovedDate(date(12, 1, 5), cut)).toBe(false)
    expect(isRemovedDate(date(13, 1, 5), cut)).toBe(true)
    expect(isRemovedDate(date(1, 2, 5), cut)).toBe(true)
    expect(isRemovedDate(date(13, 1, 4), cut)).toBe(false)
    expect(isRemovedDate(date(13, 1, 5), frame)).toBe(false)
  })

  it("goes from the era's end straight to the next year", () => {
    expect(rpgDateToDays(date(1, 0, 6), cut)).toBe(6 * 89 - 47)
    expect(rpgDaysBetween(date(12, 1, 5), date(1, 0, 6), cut)).toBe(1)
    expect(daysToRPGDate(rpgDateToDays(date(12, 1, 5), cut) + 1, cut)).toEqual(date(1, 0, 6))
    expect(daysToRPGDate(rpgDateToDays(date(1, 0, 6), cut) - 1, cut)).toEqual(date(12, 1, 5))
  })

  it("makes each year as long as its days, and turns day numbers back into dates", () => {
    // A cut before year 0 too
    const both = calendarFrame(
      months,
      [],
      [kings, { ...ruin, start: date(1, 0, -10), end: date(5, 0, -3), endsYear: true }]
    )
    for (let year = -12; year <= 12; year++) {
      const start = rpgDateToDays(date(1, 0, year), both)
      expect(rpgDateToDays(date(1, 0, year + 1), both) - start).toBe(daysInYear(year, both))
    }
    for (let n = rpgDateToDays(date(1, 0, -4), both); n < rpgDateToDays(date(1, 0, 7), both); n++) {
      expect(rpgDateToDays(daysToRPGDate(n, both), both)).toBe(n)
    }
    expect(daysInYear(-3, both)).toBe(5)
  })

  it("bounds the year by the era's end, and fits dates into what is left", () => {
    expect(yearBounds(5, cut)).toEqual([date(1, 0, 5), date(12, 1, 5)])
    expect(monthBounds(1, 5, cut)[1]).toEqual(date(12, 1, 5))
    expect(fitDateToYear(date(20, 1, 5), cut)).toEqual(date(12, 1, 5))
    expect(fitDateToYear(date(3, 2, 5), cut)).toEqual(date(3, 1, 5))
  })

  it("carries weeks on across the cut", () => {
    const end = weekdayOf(date(12, 1, 5), cut, 7, 0)!
    expect(weekdayOf(date(1, 0, 6), cut, 7, 0)).toBe((end + 1) % 7)
  })

  it("still counts the months a cut removes", () => {
    expect(wholeMonthsBetween(date(1, 0, 5), date(1, 0, 6), cut)).toBe(3)
  })

  it("refuses event dates on removed days", () => {
    expect(eventDateIssues(date(12, 1, 5), null, cut)).toEqual([])
    expect(eventDateIssues(date(13, 1, 5), null, cut)).toEqual([
      { field: "startDate", code: "after_year_end" }
    ])
    expect(eventDateIssues(date(1, 0, 5), date(1, 2, 5), cut)).toEqual([
      { field: "endDate", code: "after_year_end" }
    ])
    expect(
      eventDateIssues(date(1, 0, 4), null, cut, {
        unit: "year",
        every: 1,
        until: date(20, 1, 5)
      })
    ).toEqual([{ field: "repeatUntil", code: "after_year_end" }])
  })

  it("finds the shorter gaps across the cut", () => {
    expect(shortestRepeatGap({ unit: "year", every: 1 }, date(10, 1, 0), frame)).toBe(89)
    expect(shortestRepeatGap({ unit: "year", every: 1 }, date(10, 1, 0), cut)).toBe(42)
    // 1 Secundo 5 to 1 Primo 6: 12 days
    expect(shortestRepeatGap({ unit: "month", every: 1 }, date(1, 0, 0), cut)).toBe(12)
    // The occurrence of year 5 is removed: 20 Secundo 4 to 20 Secundo 6 is longer than others
    expect(shortestRepeatGap({ unit: "year", every: 1 }, date(20, 1, 0), cut)).toBe(89)
    expect(shortestRepeatGap({ unit: "year", every: 5 }, date(20, 1, 0), cut)).toBe(5 * 89)
    // Cuts before the start do not count
    expect(shortestRepeatGap({ unit: "year", every: 1 }, date(10, 1, 6), cut)).toBe(89)
  })

  it("gives eras the month lengths without cuts", () => {
    expect(frameEraCalendar(cut).monthCount).toBe(3)
    expect(frameEraCalendar(cut).monthDays(2, 5)).toBe(31)
  })
})
