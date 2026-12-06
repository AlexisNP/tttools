import { describe, expect, it } from "vitest"
import type { DateShiftUnit, RPGDate } from "@@/models/Date"
import type { Era } from "@@/models/Era"
import {
  calendarFrame,
  daysInYear,
  daysToRPGDate,
  eventDateIssues,
  eventOccurrences,
  fitDateToYear,
  frameEraCalendar,
  isLeapYear,
  isRemovedDate,
  monthBounds,
  monthDays,
  previousOccurrence,
  repeatSteps,
  rpgDateToDays,
  rpgDaysBetween,
  seriesLength,
  shiftDate,
  shortestRepeatGap,
  stepMonth,
  weekdayOf,
  wholeMonthsBetween,
  yearBounds
} from "#shared/utils/calendar"
import { brief, date, event, frame, months } from "./fixtures"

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

describe("eras ending their year early, in repeats", () => {
  // An era ends on 12 Secundo, year 5, and the year with it: the rest of the year never happens
  const kings: Era = {
    name: "Âge des Rois",
    acronym: "AR",
    start: date(1, 0, 0),
    end: date(12, 1, 5),
    resetYears: true,
    endsYear: true
  }
  const cut = calendarFrame(months, [], [kings])
  const yearly = event(date(20, 1, 0), { unit: "year", every: 1 })

  it("skips occurrences on removed days, and does not number them", () => {
    expect(brief(eventOccurrences(yearly, date(1, 0, 3), date(31, 2, 7), cut))).toEqual([
      "3:20/1/3",
      "4:20/1/4",
      "5:20/1/6",
      "6:20/1/7"
    ])
    // 10 Secundo is still there in year 5
    const early = event(date(10, 1, 0), { unit: "year", every: 1 })
    expect(brief(eventOccurrences(early, date(1, 0, 5), date(31, 2, 6), cut))).toEqual([
      "5:10/1/5",
      "6:10/1/6"
    ])
  })

  it("lists which steps the cut removes", () => {
    expect(repeatSteps(date(20, 1, 0), "year", 1, cut)!.removedSteps).toEqual([5])
    expect(repeatSteps(date(10, 1, 0), "year", 1, cut)!.removedSteps).toEqual([])
    expect(repeatSteps(date(15, 0, 0), "month", 1, cut)!.removedSteps).toEqual([16, 17])
    expect(repeatSteps(date(20, 1, 6), "year", 1, cut)!.removedSteps).toEqual([])
  })

  it("goes on monthly into the next year after the cut", () => {
    const monthly = event(date(15, 0, 0), { unit: "month", every: 1 })
    expect(brief(eventOccurrences(monthly, date(1, 0, 5), date(31, 1, 6), cut))).toEqual([
      "15:15/0/5",
      "16:15/0/6",
      "17:15/1/6"
    ])
  })

  it("numbers far-away occurrences like a walk from the start would", () => {
    const monthly = event(date(15, 0, 0), { unit: "month", every: 2 })
    const [found] = eventOccurrences(monthly, date(1, 0, 100), null, cut, 1)

    let walked = 0
    for (let rank = 0; rank < 100 * 3 + found!.startDate.month; rank += 2) {
      if (monthDays(rank % 3, Math.floor(rank / 3), cut) >= 15) walked++
    }
    expect(found!.index).toBe(walked)
    expect(found!.startDate.year).toBe(100)
  })

  it("finds the occurrence before a cut, and counts up to an end date", () => {
    expect(previousOccurrence(yearly, date(1, 0, 6), cut)?.startDate).toEqual(date(20, 1, 4))
    expect(
      seriesLength({ ...yearly, repeat: { unit: "year", every: 1, until: date(1, 0, 10) } }, cut)
    ).toBe(9)
  })

  describe("relative math", () => {
    const shift = (from: RPGDate, amount: number, unit: DateShiftUnit) =>
      shiftDate(from, { amount, unit }, cut, 7)

    it("passes over the days an era removes", () => {
      expect(shift(date(12, 1, 5), 1, "days")).toEqual(date(1, 0, 6))
      expect(shift(date(1, 0, 6), -1, "days")).toEqual(date(12, 1, 5))
      // 11 and 12 Secundo, then 1 to 5 Primo
      expect(shift(date(10, 1, 5), 1, "weeks")).toEqual(date(5, 0, 6))
      expect(weekdayOf(date(5, 0, 6), cut, 7, 0)).toBe(weekdayOf(date(10, 1, 5), cut, 7, 0))
    })

    it("steps over the months an era removes", () => {
      expect(stepMonth(date(20, 0, 5), 1, cut)).toEqual(date(12, 1, 5))
      expect(stepMonth(date(12, 1, 5), 1, cut)).toEqual(date(12, 0, 6))
      expect(stepMonth(date(20, 0, 6), -1, cut)).toEqual(date(12, 1, 5))
    })

    it("lands months and years in removed days on the era's last day", () => {
      expect(shift(date(20, 0, 5), 1, "months")).toEqual(date(12, 1, 5))
      expect(shift(date(20, 0, 5), 2, "months")).toEqual(date(12, 1, 5))
      expect(shift(date(20, 0, 5), 3, "months")).toEqual(date(20, 0, 6))
      expect(shift(date(20, 2, 4), 1, "years")).toEqual(date(12, 1, 5))
    })
  })
})
