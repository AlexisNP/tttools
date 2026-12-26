import { describe, expect, it } from "vitest"
import type { EventRepeat } from "@@/models/CalendarEvent"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import {
  calendarFrame,
  eventDateIssues,
  eventOccurrences,
  monthBounds,
  nearestOccurrenceOutside,
  nextOccurrence,
  previousOccurrence,
  repeatGapFits,
  seriesLength,
  shortestRepeatGap
} from "#shared/utils/calendar"
import { date, event, frame } from "./fixtures"

const LONG_CYCLES = [9973, 9967, 9949, 9941, 9931, 9929, 9923, 9907, 9901, 9887, 9883, 9871]
const FAST = 2_000

const twelveMonths: CalendarMonth[] = Array.from({ length: 12 }, (_, position) => ({
  name: `Month ${position}`,
  days: 30,
  position
}))
const longCycles = calendarFrame(
  twelveMonths,
  LONG_CYCLES.map((every) => ({ month: 1, days: 1, every, offset: 0 }))
)
const yearly: EventRepeat = { unit: "year", every: 1 }

describe("leap rules with very long cycles", () => {
  const rareDay = event(date(42, 1, 0), yearly)

  it("accepts an event on a day that almost never comes back", { timeout: FAST }, () => {
    expect(eventDateIssues(rareDay.startDate, null, longCycles, yearly)).toEqual([])
  })

  it("stops looking for that day", { timeout: FAST }, () => {
    expect(eventOccurrences(rareDay, ...monthBounds(1, 5, longCycles), longCycles)).toEqual([])
    expect(nextOccurrence(rareDay, date(1, 0, 5), longCycles)).toBeNull()
    expect(previousOccurrence(rareDay, date(1, 0, 5), longCycles)?.index).toBe(0)
    expect(
      nearestOccurrenceOutside([rareDay], ...monthBounds(1, 5, longCycles), "next", longCycles)
    ).toBeNull()
  })

  it("shows many repeats of a leap day in a far year", { timeout: FAST }, () => {
    const shortened = calendarFrame(
      twelveMonths,
      LONG_CYCLES.map((every) => ({ month: 1, days: -1, every, offset: 1 }))
    )
    const events = Array.from({ length: 2_000 }, (_, year) => event(date(30, 1, year + 2), yearly))
    const view = monthBounds(1, 1_000_000, shortened)
    const shown = events.flatMap((repeated) => eventOccurrences(repeated, ...view, shortened))

    expect(shown).toHaveLength(2_000)
  })

  it("numbers the occurrences of an event in order, however far", { timeout: FAST }, () => {
    const repeated = event(date(30, 1, 0), { unit: "month", every: 1 })
    const indexes = [100, 5_000, 900_000].flatMap((year) =>
      eventOccurrences(repeated, date(1, 0, year), date(30, 11, year), longCycles).map(
        ({ index }) => index
      )
    )

    expect(new Set(indexes).size).toBe(36)
    expect(indexes).toEqual(indexes.toSorted((a, b) => a - b))
  })
})

describe("dates that are not numbers", () => {
  it.each(["day", "month", "year"] as const)(
    "never repeats an event without a year, every %s",
    { timeout: FAST },
    (unit) => {
      for (const year of ["x", undefined, Number.NaN, Infinity] as unknown as number[]) {
        const broken = event(date(1, 0, year), { unit, every: 1 })
        const view = monthBounds(0, 1, frame)

        expect(eventOccurrences(broken, ...view, frame)).toEqual([])
        expect(previousOccurrence(broken, date(1, 0, 5), frame)).toBeNull()
        expect(nearestOccurrenceOutside([broken], ...view, "prev", frame)).toBeNull()
        expect(
          seriesLength({ ...broken, repeat: { unit, every: 1, until: date(1, 0, 9) } }, frame)
        ).toBe(1)
      }
    }
  )
})

describe("repeatGapFits", () => {
  it("agrees with the shortest gap", () => {
    const leap = calendarFrame(twelveMonths, [{ month: 1, days: -2, every: 4, offset: 0 }])

    for (const unit of ["day", "month", "year"] as const) {
      for (const every of [1, 2, 5]) {
        const gap = shortestRepeatGap({ unit, every }, date(1, 1, 0), leap)
        for (const length of [1, gap - 1, gap, gap + 1].filter((days) => days > 0)) {
          expect(repeatGapFits(length, { unit, every }, date(1, 1, 0), leap)).toBe(length <= gap)
        }
      }
    }
  })
})
