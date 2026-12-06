import { describe, expect, it } from "vitest"
import type { RPGDate } from "@@/models/Date"
import {
  calendarFrame,
  compareRPGDates,
  daysToRPGDate,
  isRPGDateInSpan,
  isSameRPGDate,
  monthBounds,
  rpgDateToDays,
  rpgDaysBetween,
  rpgSpanInDays,
  rpgSpansOverlap,
  weekdayOf,
  weekDaysToDate,
  weekDaysToRPGDate,
  weekStartFromToday,
  yearBounds
} from "#shared/utils/calendar"
import { date, frame, months } from "./fixtures"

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

describe("weekDaysToRPGDate", () => {
  it("is daysToRPGDate when every day is in the week", () => {
    for (let n = -300; n < 300; n += 7) {
      expect(weekDaysToRPGDate(n, frame)).toEqual(daysToRPGDate(n, frame))
      expect(weekDaysToDate(weekDaysToRPGDate(n, frame), frame)).toBe(n)
    }
  })
})
