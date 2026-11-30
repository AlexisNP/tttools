import { describe, expect, it } from "vitest"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import {
  compareRPGDates,
  countDaysPerYear,
  daysToRPGDate,
  describeDuration,
  describeRelativeDate,
  eventDateIssues,
  isRPGDateInSpan,
  isSameRPGDate,
  monthBounds,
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
const date = (day: number, month: number, year: number): RPGDate => ({ day, month, year })

describe("sortMonths", () => {
  it("orders months by position without touching the input", () => {
    const shuffled = [months[2]!, months[0]!, months[1]!]

    expect(sortMonths(shuffled).map((m) => m.name)).toEqual(["Primo", "Secundo", "Tertio"])
    expect(shuffled[0]!.name).toBe("Tertio")
  })
})

describe("countDaysPerYear", () => {
  it("sums the days of every month", () => {
    expect(countDaysPerYear(months)).toBe(89)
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
    expect(rpgDateToDays(date(1, 0, 0), months)).toBe(0)
    expect(rpgDateToDays(date(30, 0, 0), months)).toBe(29)
  })

  it("adds only the months before the date's month", () => {
    expect(rpgDateToDays(date(1, 1, 0), months)).toBe(30)
    expect(rpgDateToDays(date(1, 2, 0), months)).toBe(58)
    expect(rpgDateToDays(date(31, 2, 0), months)).toBe(88)
  })

  it("adds whole years, including negative ones", () => {
    expect(rpgDateToDays(date(1, 0, 1), months)).toBe(89)
    expect(rpgDateToDays(date(1, 0, -1), months)).toBe(-89)
    expect(rpgDateToDays(date(31, 2, -1), months)).toBe(-1)
  })

  it("does not depend on how positions are numbered", () => {
    const oneBased = months.map((m, i) => ({ ...m, position: i + 1 }))
    const sparse = months.map((m, i) => ({ ...m, position: (i + 1) * 10 }))

    for (const d of [date(1, 1, 0), date(15, 2, 3), date(28, 1, -2)]) {
      expect(rpgDateToDays(d, sortMonths(oneBased))).toBe(rpgDateToDays(d, months))
      expect(rpgDateToDays(d, sortMonths(sparse))).toBe(rpgDateToDays(d, months))
    }
  })

  it("accepts numeric strings coming from form inputs", () => {
    const fromInput = { day: "1", month: "1", year: "2" } as unknown as RPGDate

    expect(rpgDateToDays(fromInput, months)).toBe(rpgDateToDays(date(1, 1, 2), months))
  })
})

describe("rpgDaysBetween", () => {
  it("is positive towards the future and negative towards the past", () => {
    expect(rpgDaysBetween(date(1, 0, 0), date(1, 1, 0), months)).toBe(30)
    expect(rpgDaysBetween(date(1, 1, 0), date(1, 0, 0), months)).toBe(-30)
  })

  it("crosses year boundaries", () => {
    expect(rpgDaysBetween(date(31, 2, 0), date(1, 0, 1), months)).toBe(1)
    expect(rpgDaysBetween(date(1, 0, -1), date(1, 0, 1), months)).toBe(178)
  })
})

describe("isSameRPGDate", () => {
  it("compares dates", () => {
    expect(isSameRPGDate(date(5, 1, 3), date(5, 1, 3), months)).toBe(true)
    expect(isSameRPGDate(date(5, 1, 3), date(6, 1, 3), months)).toBe(false)
    expect(isSameRPGDate(date(5, 1, 3), date(5, 1, 4), months)).toBe(false)
  })

  it("is false when a date is missing, like an event without end date", () => {
    expect(isSameRPGDate(date(5, 1, 3), null, months)).toBe(false)
    expect(isSameRPGDate(undefined, date(5, 1, 3), months)).toBe(false)
  })

  it("treats a numeric string year as the same date", () => {
    const fromInput = { day: 5, month: 1, year: "3" } as unknown as RPGDate

    expect(isSameRPGDate(fromInput, date(5, 1, 3), months)).toBe(true)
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
    describeRelativeDate(from, target, months, formatting)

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
    expect(monthBounds(1, 5, months)).toEqual([date(1, 1, 5), date(28, 1, 5)])
  })

  it("gives the first and last day of a year, or of several", () => {
    expect(yearBounds(5, months)).toEqual([date(1, 0, 5), date(31, 2, 5)])
    expect(yearBounds(5, months, 15)).toEqual([date(1, 0, 5), date(31, 2, 15)])
  })
})

describe("spans", () => {
  it("counts a missing end, or an end before the start, as a one-day span", () => {
    const start = rpgDateToDays(date(10, 1, 5), months)

    expect(rpgSpanInDays(date(10, 1, 5), undefined, months)).toEqual([start, start])
    expect(rpgSpanInDays(date(10, 1, 5), date(2, 1, 5), months)).toEqual([start, start])
  })

  it("tells whether a date is within a span, ends included", () => {
    const [start, end] = [date(25, 0, 5), date(2, 2, 5)]

    expect(isRPGDateInSpan(date(25, 0, 5), start, end, months)).toBe(true)
    expect(isRPGDateInSpan(date(14, 1, 5), start, end, months)).toBe(true)
    expect(isRPGDateInSpan(date(2, 2, 5), start, end, months)).toBe(true)
    expect(isRPGDateInSpan(date(24, 0, 5), start, end, months)).toBe(false)
    expect(isRPGDateInSpan(date(3, 2, 5), start, end, months)).toBe(false)
  })

  it("follows spans across years", () => {
    expect(isRPGDateInSpan(date(1, 0, 6), date(20, 2, 5), date(5, 0, 6), months)).toBe(true)
  })

  it("detects overlapping periods", () => {
    const secundo = monthBounds(1, 5, months)

    // starts before, ends after: covers the whole month
    expect(rpgSpansOverlap([date(25, 0, 5), date(2, 2, 5)], secundo, months)).toBe(true)
    // ends on the first day of the month
    expect(rpgSpansOverlap([date(20, 0, 5), date(1, 1, 5)], secundo, months)).toBe(true)
    // one-day event inside
    expect(rpgSpansOverlap([date(10, 1, 5), undefined], secundo, months)).toBe(true)
    // entirely before / after
    expect(rpgSpansOverlap([date(1, 0, 5), date(30, 0, 5)], secundo, months)).toBe(false)
    expect(rpgSpansOverlap([date(1, 2, 5), undefined], secundo, months)).toBe(false)
  })
})

describe("wholeMonthsBetween", () => {
  it("counts complete months only", () => {
    expect(wholeMonthsBetween(date(10, 0, 5), date(10, 1, 5), months)).toBe(1)
    expect(wholeMonthsBetween(date(10, 0, 5), date(9, 1, 5), months)).toBe(0)
    expect(wholeMonthsBetween(date(10, 0, 5), date(10, 0, 7), months)).toBe(6)
  })

  it("completes a month on the last day when the start day does not exist there", () => {
    // 30 Primo → Secundo has 28 days: its 28th completes the month
    expect(wholeMonthsBetween(date(30, 0, 5), date(28, 1, 5), months)).toBe(1)
    expect(wholeMonthsBetween(date(30, 0, 5), date(27, 1, 5), months)).toBe(0)
  })

  it("never goes negative", () => {
    expect(wholeMonthsBetween(date(5, 0, 5), date(5, 0, 5), months)).toBe(0)
  })
})

describe("eventDateIssues", () => {
  it("accepts valid dates, with or without an end", () => {
    expect(eventDateIssues(date(28, 1, 5), null, months)).toEqual([])
    expect(eventDateIssues(date(30, 0, 5), date(31, 2, 5), months)).toEqual([])
    expect(eventDateIssues(date(5, 1, 5), date(5, 1, 5), months)).toEqual([])
  })

  it("rejects a day past the end of its month", () => {
    expect(eventDateIssues(date(29, 1, 5), null, months)).toEqual([
      { field: "startDate", code: "day_out_of_month" }
    ])
    expect(eventDateIssues(date(1, 0, 5), date(31, 0, 5), months)).toEqual([
      { field: "endDate", code: "day_out_of_month" }
    ])
  })

  it("rejects a month that does not exist in the year", () => {
    expect(eventDateIssues(date(1, 3, 5), null, months)).toEqual([
      { field: "startDate", code: "month_out_of_year" }
    ])
    expect(eventDateIssues(date(1, -1, 5), null, months)).toEqual([
      { field: "startDate", code: "month_out_of_year" }
    ])
  })

  it("rejects an end before the start", () => {
    expect(eventDateIssues(date(10, 1, 5), date(9, 1, 5), months)).toEqual([
      { field: "endDate", code: "before_start" }
    ])
    expect(eventDateIssues(date(1, 0, 6), date(31, 2, 5), months)).toEqual([
      { field: "endDate", code: "before_start" }
    ])
  })

  it("checks the repeat's end date like the others, and not before the start", () => {
    const repeat = (until: RPGDate) => ({ unit: "month" as const, every: 1, until })

    expect(eventDateIssues(date(1, 0, 5), null, months, repeat(date(1, 0, 9)))).toEqual([])
    expect(eventDateIssues(date(1, 0, 5), null, months, repeat(date(29, 1, 9)))).toEqual([
      { field: "repeatUntil", code: "day_out_of_month" }
    ])
    expect(eventDateIssues(date(1, 0, 5), null, months, repeat(date(30, 2, 4)))).toEqual([
      { field: "repeatUntil", code: "before_start" }
    ])
  })

  it("rejects occurrences lasting longer than the gap to the next one", () => {
    const monthly = { unit: "month" as const, every: 1 }

    // From the 1st, the shortest month is 28 days: a 28-day event fits, 29 days overlap
    expect(eventDateIssues(date(1, 0, 5), date(28, 0, 5), months, monthly)).toEqual([])
    expect(eventDateIssues(date(1, 0, 5), date(29, 0, 5), months, monthly)).toEqual([
      { field: "repeat", code: "longer_than_interval" }
    ])
    expect(
      eventDateIssues(date(1, 0, 5), date(3, 0, 5), months, { unit: "day", every: 2 })
    ).toEqual([{ field: "repeat", code: "longer_than_interval" }])
    // A single-day event always fits
    expect(eventDateIssues(date(1, 0, 5), null, months, { unit: "day", every: 1 })).toEqual([])
  })

  it("reports problems on both dates", () => {
    expect(eventDateIssues(date(31, 1, 5), date(1, 7, 5), months)).toEqual([
      { field: "startDate", code: "day_out_of_month" },
      { field: "endDate", code: "month_out_of_year" }
    ])
  })
})

describe("shortestRepeatGap", () => {
  it("counts days and years directly", () => {
    expect(shortestRepeatGap({ unit: "day", every: 3 }, 1, months)).toBe(3)
    expect(shortestRepeatGap({ unit: "year", every: 2 }, 1, months)).toBe(178)
  })

  it("takes the shortest run of months between two occurrences", () => {
    expect(shortestRepeatGap({ unit: "month", every: 1 }, 1, months)).toBe(28)
    // Primo + Secundo = 58, Secundo + Tertio = 59, Tertio + Primo = 61
    expect(shortestRepeatGap({ unit: "month", every: 2 }, 1, months)).toBe(58)
    // A year (89) and one more month
    expect(shortestRepeatGap({ unit: "month", every: 4 }, 1, months)).toBe(117)
  })

  it("lengthens the gap over months skipped for being too short", () => {
    // The 30th: Secundo (28 days) is skipped, Tertio → Primo is 31 days
    expect(shortestRepeatGap({ unit: "month", every: 1 }, 30, months)).toBe(31)
    // The 31st only exists in Tertio: once a year
    expect(shortestRepeatGap({ unit: "month", every: 1 }, 31, months)).toBe(89)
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
      expect(daysToRPGDate(rpgDateToDays(d, months), months)).toEqual(d)
    }
  })

  it("counts from day 1 of year 0", () => {
    expect(daysToRPGDate(0, months)).toEqual(date(1, 0, 0))
    expect(daysToRPGDate(-1, months)).toEqual(date(31, 2, -1))
    expect(daysToRPGDate(30, months)).toEqual(date(1, 1, 0))
  })
})

describe("weekdayOf", () => {
  it("starts year 0 on the start weekday", () => {
    expect(weekdayOf(date(1, 0, 0), months, 7, 0)).toBe(0)
    expect(weekdayOf(date(1, 0, 0), months, 7, 3)).toBe(3)
  })

  it("moves one weekday per day and wraps at the end of the week", () => {
    expect(weekdayOf(date(2, 0, 0), months, 7, 0)).toBe(1)
    expect(weekdayOf(date(7, 0, 0), months, 7, 0)).toBe(6)
    expect(weekdayOf(date(8, 0, 0), months, 7, 0)).toBe(0)
    expect(weekdayOf(date(5, 0, 0), months, 7, 4)).toBe(1)
  })

  it("runs on across months and years, even when they are not whole weeks", () => {
    // 30 days in Primo: 1 Secundo is day 30 of the year
    expect(weekdayOf(date(1, 1, 0), months, 7, 0)).toBe(2)
    expect(weekdayOf(date(30, 0, 0), months, 7, 0)).toBe(1)
    // 89 days per year: year 1 starts 89 days later
    expect(weekdayOf(date(1, 0, 1), months, 7, 0)).toBe(5)
    expect(weekdayOf(date(31, 2, 0), months, 7, 0)).toBe(4)
    expect(weekdayOf(date(1, 0, 3209), months, 10, 0)).toBe((3209 * 89) % 10)
  })

  it("counts backwards before year 0", () => {
    expect(weekdayOf(date(31, 2, -1), months, 7, 0)).toBe(6)
    expect(weekdayOf(date(1, 0, -1), months, 7, 0)).toBe(2)
    expect(weekdayOf(date(31, 2, -1), months, 7, 2)).toBe(1)
    // Day -31106: -31110 is a whole number of 5-day weeks
    expect(weekdayOf(date(15, 1, -350), months, 5, 0)).toBe(4)
  })

  it("gives consecutive weekdays to consecutive days across a year change", () => {
    const lastOfYear = weekdayOf(date(31, 2, -1), months, 10, 6)
    const firstOfYear = weekdayOf(date(1, 0, 0), months, 10, 6)

    expect(firstOfYear).toBe((lastOfYear + 1) % 10)
  })
})

describe("weekStartFromToday", () => {
  it("is the start weekday that puts today on the chosen weekday", () => {
    for (const today of [date(1, 0, 0), date(17, 1, 5), date(31, 2, -1), date(23, 2, 3209)]) {
      for (const weekLength of [2, 7, 10]) {
        for (let todayWeekday = 0; todayWeekday < weekLength; todayWeekday++) {
          const weekStart = weekStartFromToday(today, todayWeekday, months, weekLength)

          expect(weekStart).toBeGreaterThanOrEqual(0)
          expect(weekStart).toBeLessThan(weekLength)
          expect(weekdayOf(today, months, weekLength, weekStart)).toBe(todayWeekday)
        }
      }
    }
  })

  it("is the chosen weekday when today is the first day of year 0", () => {
    expect(weekStartFromToday(date(1, 0, 0), 4, months, 7)).toBe(4)
  })
})

describe("describeDuration", () => {
  const duration = (start: RPGDate, end: RPGDate) => describeDuration(start, end, months)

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
