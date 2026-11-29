import { describe, expect, it } from "vitest"
import type { CalendarEvent, EventRepeat } from "@@/models/CalendarEvent"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import { monthBounds, yearBounds } from "#shared/utils/calendarDate"
import {
  eventOccurrences,
  hasOccurrenceBetween,
  nextOccurrence,
  previousOccurrence,
  seriesLength
} from "#shared/utils/eventRepeat"

// A 3-month year with unequal months: 30 + 28 + 31 = 89 days
const months: CalendarMonth[] = [
  { name: "Primo", days: 30, position: 0 },
  { name: "Secundo", days: 28, position: 1 },
  { name: "Tertio", days: 31, position: 2 }
]
const date = (day: number, month: number, year: number): RPGDate => ({ day, month, year })
const event = (
  startDate: RPGDate,
  repeat: EventRepeat | null = null,
  endDate?: RPGDate
): Pick<CalendarEvent, "startDate" | "endDate" | "repeat"> => ({ startDate, endDate, repeat })

/** Occurrences as "index:day/month/year" (and "→day/month/year" for an end) */
const brief = (occurrences: ReturnType<typeof eventOccurrences>) =>
  occurrences.map(
    ({ index, startDate: s, endDate: e }) =>
      `${index}:${s.day}/${s.month}/${s.year}${e ? `→${e.day}/${e.month}/${e.year}` : ""}`
  )
const inPeriod = (e: ReturnType<typeof event>, [from, to]: [RPGDate, RPGDate], limit?: number) =>
  brief(eventOccurrences(e, from, to, months, limit))

describe("eventOccurrences", () => {
  describe("an event that does not repeat", () => {
    it("is its only occurrence, when it overlaps the period", () => {
      expect(inPeriod(event(date(3, 1, 5)), monthBounds(1, 5, months))).toEqual(["0:3/1/5"])
      expect(inPeriod(event(date(3, 1, 5)), monthBounds(2, 5, months))).toEqual([])
    })

    it("counts when it started before the period and is still going on", () => {
      const war = event(date(20, 0, 5), null, date(2, 1, 5))

      expect(inPeriod(war, monthBounds(1, 5, months))).toEqual(["0:20/0/5→2/1/5"])
    })
  })

  describe("every N days", () => {
    it("steps from the start date", () => {
      // From 1 Primo, every 10 days: 1, 11, 21 Primo, then 1, 11, 21 Secundo
      expect(
        inPeriod(event(date(1, 0, 5), { unit: "day", every: 10 }), monthBounds(1, 5, months))
      ).toEqual(["3:1/1/5", "4:11/1/5", "5:21/1/5"])
    })

    it("goes straight to a period far from the start", () => {
      const daily = event(date(1, 0, -100000), { unit: "day", every: 1 })

      // 100005 years of 89 days later
      expect(inPeriod(daily, [date(1, 0, 5), date(3, 0, 5)])).toEqual([
        "8900445:1/0/5",
        "8900446:2/0/5",
        "8900447:3/0/5"
      ])
    })

    it("stops on the end date, or after the count", () => {
      const period = yearBounds(5, months)

      expect(
        inPeriod(event(date(1, 0, 5), { unit: "day", every: 1, until: date(3, 0, 5) }), period)
      ).toEqual(["0:1/0/5", "1:2/0/5", "2:3/0/5"])
      expect(inPeriod(event(date(1, 0, 5), { unit: "day", every: 7, count: 2 }), period)).toEqual([
        "0:1/0/5",
        "1:8/0/5"
      ])
    })
  })

  describe("every N months", () => {
    it("keeps the day of the month, across years", () => {
      const monthly = event(date(1, 2, -1), { unit: "month", every: 1 })

      expect(inPeriod(monthly, yearBounds(0, months))).toEqual(["1:1/0/0", "2:1/1/0", "3:1/2/0"])
    })

    it("skips months too short for the day, without counting them", () => {
      // The 30th: no 30 Secundo
      const thirtieth = event(date(30, 0, 5), { unit: "month", every: 1 })

      expect(inPeriod(thirtieth, yearBounds(5, months, 6))).toEqual([
        "0:30/0/5",
        "1:30/2/5",
        "2:30/0/6",
        "3:30/2/6"
      ])
      expect(
        inPeriod(
          event(date(30, 0, 5), { unit: "month", every: 1, count: 3 }),
          yearBounds(5, months, 9)
        )
      ).toEqual(["0:30/0/5", "1:30/2/5", "2:30/0/6"])
    })

    it("numbers occurrences after skipped months far from the start", () => {
      // 2 occurrences a year (Secundo skipped): year 1005 holds occurrences 2000 and 2001
      const thirtieth = event(date(30, 0, 5), { unit: "month", every: 1 })

      expect(inPeriod(thirtieth, yearBounds(1005, months))).toEqual([
        "2000:30/0/1005",
        "2001:30/2/1005"
      ])
    })

    it("steps several months at a time", () => {
      // Every 2 months from Primo: Tertio, then Secundo of the next year…
      expect(
        inPeriod(event(date(5, 0, 5), { unit: "month", every: 2 }), yearBounds(5, months, 6))
      ).toEqual(["0:5/0/5", "1:5/2/5", "2:5/1/6"])
    })

    it("includes a multi-day occurrence started before the period", () => {
      // 27 Primo → 3 Secundo, every month
      const fair = event(date(27, 0, 5), { unit: "month", every: 1 }, date(3, 1, 5))

      expect(inPeriod(fair, monthBounds(1, 5, months))).toEqual([
        "0:27/0/5→3/1/5",
        "1:27/1/5→5/2/5"
      ])
    })

    it("stops on the end date", () => {
      const monthly = event(date(1, 0, 5), { unit: "month", every: 1, until: date(1, 1, 5) })

      expect(inPeriod(monthly, yearBounds(5, months, 6))).toEqual(["0:1/0/5", "1:1/1/5"])
    })
  })

  describe("every N years", () => {
    it("lands on the same day and month", () => {
      expect(
        inPeriod(event(date(10, 1, 5), { unit: "year", every: 2 }), yearBounds(5, months, 10))
      ).toEqual(["0:10/1/5", "1:10/1/7", "2:10/1/9"])
    })
  })

  it("never returns occurrences before the event starts", () => {
    expect(
      inPeriod(event(date(1, 0, 5), { unit: "day", every: 1 }), yearBounds(4, months))
    ).toEqual([])
  })

  it("returns at most `limit` occurrences", () => {
    expect(
      inPeriod(event(date(1, 0, 5), { unit: "day", every: 1 }), yearBounds(5, months), 5)
    ).toHaveLength(5)
    expect(
      inPeriod(event(date(1, 0, 5), { unit: "day", every: 1 }), yearBounds(5, months, 50))
    ).toHaveLength(1000)
  })
})

describe("hasOccurrenceBetween", () => {
  const monthly = event(date(1, 0, 5), { unit: "month", every: 1 })

  it("tells whether any occurrence falls in the period", () => {
    expect(hasOccurrenceBetween(monthly, date(2, 0, 6), date(30, 0, 6), months)).toBe(false)
    expect(hasOccurrenceBetween(monthly, ...monthBounds(2, 6, months), months)).toBe(true)
    expect(hasOccurrenceBetween(monthly, ...yearBounds(-100, months, 4), months)).toBe(false)
  })
})

describe("nextOccurrence", () => {
  it("finds the first occurrence on or after a date", () => {
    const monthly = event(date(1, 0, 5), { unit: "month", every: 1 })

    expect(nextOccurrence(monthly, date(1, 0, 5), months)).toMatchObject({ index: 0 })
    expect(nextOccurrence(monthly, date(2, 0, 5), months)).toEqual({
      index: 1,
      startDate: date(1, 1, 5)
    })
    expect(nextOccurrence(monthly, date(1, 0, 1), months)).toEqual({
      index: 0,
      startDate: date(1, 0, 5)
    })
  })

  it("includes an occurrence still going on", () => {
    const fair = event(date(27, 0, 5), { unit: "month", every: 1 }, date(3, 1, 5))

    expect(nextOccurrence(fair, date(2, 1, 5), months)?.index).toBe(0)
  })

  it("is null once the series is over", () => {
    const twice = event(date(1, 0, 5), { unit: "year", every: 1, count: 2 })

    expect(nextOccurrence(twice, date(2, 0, 6), months)).toBeNull()
    expect(nextOccurrence(event(date(1, 0, 5)), date(2, 0, 5), months)).toBeNull()
  })
})

describe("previousOccurrence", () => {
  it("finds the last occurrence starting on or before a date", () => {
    const monthly = event(date(1, 0, 5), { unit: "month", every: 1 })

    expect(previousOccurrence(monthly, date(1, 1, 5), months)).toEqual({
      index: 1,
      startDate: date(1, 1, 5)
    })
    expect(previousOccurrence(monthly, date(20, 2, 105), months)).toEqual({
      index: 302,
      startDate: date(1, 2, 105)
    })
  })

  it("goes back past long gaps and skipped months", () => {
    const thirtieth = event(date(30, 0, 5), { unit: "month", every: 1 })
    const rare = event(date(1, 0, 5), { unit: "month", every: 900 })

    // 30 Secundo does not exist: the previous one is 30 Primo
    expect(previousOccurrence(thirtieth, date(28, 1, 5), months)?.startDate).toEqual(date(30, 0, 5))
    // 900 months = 300 years later
    expect(previousOccurrence(rare, date(1, 0, 400), months)).toEqual({
      index: 1,
      startDate: date(1, 0, 305)
    })
  })

  it("stops at the end of the series", () => {
    const counted = event(date(1, 0, 5), { unit: "day", every: 1, count: 3 })
    const until = event(date(1, 0, 5), { unit: "day", every: 1, until: date(10, 0, 5) })

    expect(previousOccurrence(counted, date(1, 0, 50), months)?.startDate).toEqual(date(3, 0, 5))
    expect(previousOccurrence(until, date(1, 0, 50), months)?.startDate).toEqual(date(10, 0, 5))
  })

  it("is null before the event, and keeps the end of multi-day events", () => {
    const fair = event(date(27, 0, 5), { unit: "month", every: 1 }, date(3, 1, 5))

    expect(previousOccurrence(fair, date(26, 0, 5), months)).toBeNull()
    expect(previousOccurrence(fair, date(28, 1, 5), months)).toEqual({
      index: 1,
      startDate: date(27, 1, 5),
      endDate: date(5, 2, 5)
    })
  })
})

describe("seriesLength", () => {
  it("is 1 without repeat, the count when there is one, null when endless", () => {
    expect(seriesLength(event(date(1, 0, 5)), months)).toBe(1)
    expect(seriesLength(event(date(1, 0, 5), { unit: "year", every: 1, count: 12 }), months)).toBe(
      12
    )
    expect(seriesLength(event(date(1, 0, 5), { unit: "day", every: 1 }), months)).toBeNull()
  })

  it("counts the occurrences up to the end date, skipped months excluded", () => {
    const until = (repeat: EventRepeat) => seriesLength(event(date(30, 0, 5), repeat), months)

    // 30 Primo 5, 30 Tertio 5, 30 Primo 6 (no 30 Secundo)
    expect(until({ unit: "month", every: 1, until: date(15, 1, 6) })).toBe(3)
    expect(until({ unit: "day", every: 10, until: date(30, 0, 5) })).toBe(1)
  })
})
