import { describe, expect, it } from "vitest"
import type { CalendarEvent, EventRepeat } from "@@/models/CalendarEvent"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import type { Era } from "@@/models/Era"
import {
  calendarFrame,
  monthBounds,
  monthDays,
  REPEAT_CYCLE_LIMIT,
  repeatSteps,
  rpgDateToDays,
  yearBounds
} from "#shared/utils/calendarDate"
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
const frame = calendarFrame(months)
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
  brief(eventOccurrences(e, from, to, frame, limit))

describe("eventOccurrences", () => {
  describe("an event that does not repeat", () => {
    it("is its only occurrence, when it overlaps the period", () => {
      expect(inPeriod(event(date(3, 1, 5)), monthBounds(1, 5, frame))).toEqual(["0:3/1/5"])
      expect(inPeriod(event(date(3, 1, 5)), monthBounds(2, 5, frame))).toEqual([])
    })

    it("counts when it started before the period and is still going on", () => {
      const war = event(date(20, 0, 5), null, date(2, 1, 5))

      expect(inPeriod(war, monthBounds(1, 5, frame))).toEqual(["0:20/0/5→2/1/5"])
    })
  })

  describe("every N days", () => {
    it("steps from the start date", () => {
      // From 1 Primo, every 10 days: 1, 11, 21 Primo, then 1, 11, 21 Secundo
      expect(
        inPeriod(event(date(1, 0, 5), { unit: "day", every: 10 }), monthBounds(1, 5, frame))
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
      const period = yearBounds(5, frame)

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

      expect(inPeriod(monthly, yearBounds(0, frame))).toEqual(["1:1/0/0", "2:1/1/0", "3:1/2/0"])
    })

    it("skips months too short for the day, without counting them", () => {
      // The 30th: no 30 Secundo
      const thirtieth = event(date(30, 0, 5), { unit: "month", every: 1 })

      expect(inPeriod(thirtieth, yearBounds(5, frame, 6))).toEqual([
        "0:30/0/5",
        "1:30/2/5",
        "2:30/0/6",
        "3:30/2/6"
      ])
      expect(
        inPeriod(
          event(date(30, 0, 5), { unit: "month", every: 1, count: 3 }),
          yearBounds(5, frame, 9)
        )
      ).toEqual(["0:30/0/5", "1:30/2/5", "2:30/0/6"])
    })

    it("numbers occurrences after skipped months far from the start", () => {
      // 2 occurrences a year (Secundo skipped): year 1005 holds occurrences 2000 and 2001
      const thirtieth = event(date(30, 0, 5), { unit: "month", every: 1 })

      expect(inPeriod(thirtieth, yearBounds(1005, frame))).toEqual([
        "2000:30/0/1005",
        "2001:30/2/1005"
      ])
    })

    it("steps several months at a time", () => {
      // Every 2 months from Primo: Tertio, then Secundo of the next year…
      expect(
        inPeriod(event(date(5, 0, 5), { unit: "month", every: 2 }), yearBounds(5, frame, 6))
      ).toEqual(["0:5/0/5", "1:5/2/5", "2:5/1/6"])
    })

    it("includes a multi-day occurrence started before the period", () => {
      // 27 Primo → 3 Secundo, every month
      const fair = event(date(27, 0, 5), { unit: "month", every: 1 }, date(3, 1, 5))

      expect(inPeriod(fair, monthBounds(1, 5, frame))).toEqual(["0:27/0/5→3/1/5", "1:27/1/5→5/2/5"])
    })

    it("stops on the end date", () => {
      const monthly = event(date(1, 0, 5), { unit: "month", every: 1, until: date(1, 1, 5) })

      expect(inPeriod(monthly, yearBounds(5, frame, 6))).toEqual(["0:1/0/5", "1:1/1/5"])
    })
  })

  describe("every N years", () => {
    it("lands on the same day and month", () => {
      expect(
        inPeriod(event(date(10, 1, 5), { unit: "year", every: 2 }), yearBounds(5, frame, 10))
      ).toEqual(["0:10/1/5", "1:10/1/7", "2:10/1/9"])
    })
  })

  it("never returns occurrences before the event starts", () => {
    expect(inPeriod(event(date(1, 0, 5), { unit: "day", every: 1 }), yearBounds(4, frame))).toEqual(
      []
    )
  })

  it("returns at most `limit` occurrences", () => {
    expect(
      inPeriod(event(date(1, 0, 5), { unit: "day", every: 1 }), yearBounds(5, frame), 5)
    ).toHaveLength(5)
    expect(
      inPeriod(event(date(1, 0, 5), { unit: "day", every: 1 }), yearBounds(5, frame, 50))
    ).toHaveLength(1000)
  })
})

describe("hasOccurrenceBetween", () => {
  const monthly = event(date(1, 0, 5), { unit: "month", every: 1 })

  it("tells whether any occurrence falls in the period", () => {
    expect(hasOccurrenceBetween(monthly, date(2, 0, 6), date(30, 0, 6), frame)).toBe(false)
    expect(hasOccurrenceBetween(monthly, ...monthBounds(2, 6, frame), frame)).toBe(true)
    expect(hasOccurrenceBetween(monthly, ...yearBounds(-100, frame, 4), frame)).toBe(false)
  })
})

describe("nextOccurrence", () => {
  it("finds the first occurrence on or after a date", () => {
    const monthly = event(date(1, 0, 5), { unit: "month", every: 1 })

    expect(nextOccurrence(monthly, date(1, 0, 5), frame)).toMatchObject({ index: 0 })
    expect(nextOccurrence(monthly, date(2, 0, 5), frame)).toEqual({
      index: 1,
      startDate: date(1, 1, 5)
    })
    expect(nextOccurrence(monthly, date(1, 0, 1), frame)).toEqual({
      index: 0,
      startDate: date(1, 0, 5)
    })
  })

  it("includes an occurrence still going on", () => {
    const fair = event(date(27, 0, 5), { unit: "month", every: 1 }, date(3, 1, 5))

    expect(nextOccurrence(fair, date(2, 1, 5), frame)?.index).toBe(0)
  })

  it("is null once the series is over", () => {
    const twice = event(date(1, 0, 5), { unit: "year", every: 1, count: 2 })

    expect(nextOccurrence(twice, date(2, 0, 6), frame)).toBeNull()
    expect(nextOccurrence(event(date(1, 0, 5)), date(2, 0, 5), frame)).toBeNull()
  })
})

describe("previousOccurrence", () => {
  it("finds the last occurrence starting on or before a date", () => {
    const monthly = event(date(1, 0, 5), { unit: "month", every: 1 })

    expect(previousOccurrence(monthly, date(1, 1, 5), frame)).toEqual({
      index: 1,
      startDate: date(1, 1, 5)
    })
    expect(previousOccurrence(monthly, date(20, 2, 105), frame)).toEqual({
      index: 302,
      startDate: date(1, 2, 105)
    })
  })

  it("goes back past long gaps and skipped months", () => {
    const thirtieth = event(date(30, 0, 5), { unit: "month", every: 1 })
    const rare = event(date(1, 0, 5), { unit: "month", every: 900 })

    // 30 Secundo does not exist: the previous one is 30 Primo
    expect(previousOccurrence(thirtieth, date(28, 1, 5), frame)?.startDate).toEqual(date(30, 0, 5))
    // 900 months = 300 years later
    expect(previousOccurrence(rare, date(1, 0, 400), frame)).toEqual({
      index: 1,
      startDate: date(1, 0, 305)
    })
  })

  it("stops at the end of the series", () => {
    const counted = event(date(1, 0, 5), { unit: "day", every: 1, count: 3 })
    const until = event(date(1, 0, 5), { unit: "day", every: 1, until: date(10, 0, 5) })

    expect(previousOccurrence(counted, date(1, 0, 50), frame)?.startDate).toEqual(date(3, 0, 5))
    expect(previousOccurrence(until, date(1, 0, 50), frame)?.startDate).toEqual(date(10, 0, 5))
  })

  it("is null before the event, and keeps the end of multi-day events", () => {
    const fair = event(date(27, 0, 5), { unit: "month", every: 1 }, date(3, 1, 5))

    expect(previousOccurrence(fair, date(26, 0, 5), frame)).toBeNull()
    expect(previousOccurrence(fair, date(28, 1, 5), frame)).toEqual({
      index: 1,
      startDate: date(27, 1, 5),
      endDate: date(5, 2, 5)
    })
  })
})

describe("seriesLength", () => {
  it("is 1 without repeat, the count when there is one, null when endless", () => {
    expect(seriesLength(event(date(1, 0, 5)), frame)).toBe(1)
    expect(seriesLength(event(date(1, 0, 5), { unit: "year", every: 1, count: 12 }), frame)).toBe(
      12
    )
    expect(seriesLength(event(date(1, 0, 5), { unit: "day", every: 1 }), frame)).toBeNull()
  })

  it("counts the occurrences up to the end date, skipped months excluded", () => {
    const until = (repeat: EventRepeat) => seriesLength(event(date(30, 0, 5), repeat), frame)

    // 30 Primo 5, 30 Tertio 5, 30 Primo 6 (no 30 Secundo)
    expect(until({ unit: "month", every: 1, until: date(15, 1, 6) })).toBe(3)
    expect(until({ unit: "day", every: 10, until: date(30, 0, 5) })).toBe(1)
  })
})

describe("leap days", () => {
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
})

describe("eras ending their year early", () => {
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
})

describe("extra days", () => {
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
})
