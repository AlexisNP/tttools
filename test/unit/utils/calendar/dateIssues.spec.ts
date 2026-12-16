import { describe, expect, it } from "vitest"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { RPGDate } from "@@/models/Date"
import type { Era } from "@@/models/Era"
import {
  brokenEventIssue,
  calendarDateIssue,
  calendarFrame,
  eventDateIssues,
  isOrphanedEvent,
  orphanedEventIssue,
  salvagedEvent,
  shortestRepeatGap
} from "#shared/utils/calendar"
import { date, event, frame, months } from "./fixtures"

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

// An era ends on 12 Secundo, year 5, and the year with it: the rest of Secundo and Tertio
// never happen that year
const kings: Era = {
  name: "Âge des Rois",
  acronym: "AR",
  start: date(1, 0, 0),
  end: date(12, 1, 5),
  resetYears: true,
  endsYear: true
}
const cut = calendarFrame(months, [], [kings])

describe("calendarDateIssue", () => {
  it("finds no issue with a date that exists", () => {
    expect(calendarDateIssue(date(28, 1, 5), frame)).toBeNull()
    expect(calendarDateIssue(date(12, 1, 5), cut)).toBeNull()
  })

  it("says why a date does not exist, in the order eventDateIssues checks", () => {
    expect(calendarDateIssue(date(1, 3, 5), frame)).toBe("month_out_of_year")
    // A date in a deleted month
    expect(calendarDateIssue(date(21, -1, 5), frame)).toBe("month_out_of_year")
    expect(calendarDateIssue(date(13, 1, 5), cut)).toBe("after_year_end")
    expect(calendarDateIssue(date(1, 2, 5), cut)).toBe("after_year_end")
    expect(calendarDateIssue(date(29, 1, 5), frame)).toBe("day_out_of_month")
    expect(calendarDateIssue(date(0, 1, 5), frame)).toBe("day_out_of_month")
  })
})

describe("orphanedEventIssue", () => {
  it("finds nothing for an event whose dates exist", () => {
    expect(orphanedEventIssue(event(date(1, 0, 5), null, date(3, 2, 5)), frame)).toBeNull()
    expect(isOrphanedEvent(event(date(1, 0, 5)), frame)).toBe(false)
  })

  it("reports the start first, then the end", () => {
    expect(orphanedEventIssue(event(date(29, 1, 5), null, date(1, -1, 5)), frame)).toEqual({
      field: "startDate",
      code: "day_out_of_month"
    })
    expect(orphanedEventIssue(event(date(1, 1, 5), null, date(1, 2, 5)), cut)).toEqual({
      field: "endDate",
      code: "after_year_end"
    })
    expect(isOrphanedEvent(event(date(1, 1, 5), null, date(1, 2, 5)), cut)).toBe(true)
  })

  it("counts a repeat ending in a deleted month, not on a day that no longer exists", () => {
    const repeat = (until: RPGDate) => ({ unit: "day" as const, every: 7, until })

    expect(orphanedEventIssue(event(date(1, 0, 5), repeat(date(3, -1, 6))), frame)).toEqual({
      field: "repeatUntil",
      code: "month_out_of_year"
    })
    expect(orphanedEventIssue(event(date(1, 0, 5), repeat(date(20, 1, 5))), cut)).toBeNull()
    expect(orphanedEventIssue(event(date(1, 0, 5), repeat(date(29, 1, 6))), frame)).toBeNull()
  })
})

describe("brokenEventIssue", () => {
  it("finds nothing for a valid event, or for an orphaned one", () => {
    expect(brokenEventIssue(event(date(1, 0, 5), null, date(3, 0, 5)), frame)).toBeNull()
    expect(brokenEventIssue(event(date(29, 1, 5), null, date(1, 0, 5)), frame)).toBeNull()
  })

  it("reports the first issue of dates that exist but no longer fit together", () => {
    // Months swapped under an event spanning them: it ends before it starts
    expect(brokenEventIssue(event(date(25, 1, 5), null, date(3, 0, 5)), frame)).toEqual({
      field: "endDate",
      code: "before_start"
    })

    const withFeast = calendarFrame([
      ...months,
      { name: "Feast", days: 3, kind: "extra", position: 3 }
    ])
    expect(brokenEventIssue(event(date(2, 3, 5), { unit: "month", every: 1 }), withFeast)).toEqual({
      field: "repeat",
      code: "monthly_on_extra_days"
    })

    const until = { unit: "day" as const, every: 7, until: date(20, 1, 5) }
    expect(brokenEventIssue(event(date(1, 0, 5), until), cut)).toEqual({
      field: "repeatUntil",
      code: "after_year_end"
    })
  })
})

describe("salvagedEvent", () => {
  const orphan = (overrides: Partial<CalendarEvent>): CalendarEvent => ({
    id: 3,
    title: "Lost",
    startDate: date(21, -1, 5),
    removedMonths: { startDate: "Jalen" },
    ...overrides
  })

  it("moves a date of a deleted month to the year's first month, same day and year", () => {
    expect(salvagedEvent(orphan({}), frame)).toEqual({
      id: 3,
      title: "Lost",
      startDate: date(21, 0, 5),
      removedMonths: null
    })
  })

  it("moves days that no longer exist to the nearest one in their year", () => {
    expect(salvagedEvent(orphan({ startDate: date(30, 1, 5) }), frame).startDate).toEqual(
      date(28, 1, 5)
    )
    expect(salvagedEvent(orphan({ startDate: date(20, 1, 5) }), cut).startDate).toEqual(
      date(12, 1, 5)
    )
  })

  it("drops an end before the start, even when both dates exist", () => {
    expect(salvagedEvent(orphan({ endDate: date(3, -1, 4) }), frame).endDate).toBeNull()
    expect(
      salvagedEvent(orphan({ startDate: date(25, 1, 5), endDate: date(3, 0, 5) }), frame).endDate
    ).toBeNull()
    expect(salvagedEvent(orphan({ endDate: date(30, 1, 5) }), frame).endDate).toEqual(
      date(28, 1, 5)
    )
  })

  it("moves a repeat's last date that no longer exists, and drops it before the start", () => {
    const repeat = (until: RPGDate) => ({ unit: "day" as const, every: 7, until })

    expect(salvagedEvent(orphan({ repeat: repeat(date(20, 1, 5)) }), cut).repeat).toEqual(
      repeat(date(12, 1, 5))
    )
    expect(salvagedEvent(orphan({ repeat: repeat(date(3, 0, 5)) }), frame).repeat).toEqual({
      unit: "day",
      every: 7,
      until: null
    })
  })

  it("keeps an event whose dates exist and fit as it is", () => {
    const valid: CalendarEvent = {
      title: "Harvest",
      startDate: date(1, 0, 5),
      endDate: date(3, 2, 5),
      repeat: { unit: "year", every: 1, until: date(1, 0, 9) }
    }

    expect(salvagedEvent(valid, frame)).toEqual({ ...valid, removedMonths: null })
  })
})
