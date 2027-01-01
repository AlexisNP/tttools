import { describe, expect, it } from "vitest"
import type { CalendarEvent, EventRepeat } from "@@/models/CalendarEvent"
import { YEAR_MAX, type DateShiftUnit } from "@@/models/Date"
import type { Era } from "@@/models/Era"
import { calendarFrame, movedEventDates, type CalendarFrame } from "#shared/utils/calendar"
import { date, event, frame, months } from "./fixtures"

type Dates = Pick<CalendarEvent, "startDate" | "endDate" | "repeat">

const move = (
  moved: Dates,
  amount: number,
  unit: DateShiftUnit,
  on: CalendarFrame = frame,
  weekLength = 7
) => movedEventDates(moved, { amount, unit }, on, weekLength)

const alone = (startDate: Dates["startDate"], isFitted = false) => ({
  dates: { startDate, endDate: null, repeat: null },
  isFitted
})

describe("movedEventDates", () => {
  it.each([
    [3, "days", date(13, 1, 5)],
    [-10, "days", date(30, 0, 5)],
    [2, "weeks", date(24, 1, 5)],
    [-1, "weeks", date(3, 1, 5)],
    [1, "months", date(10, 2, 5)],
    [-2, "months", date(10, 2, 4)],
    [4, "years", date(10, 1, 9)],
    [-6, "years", date(10, 1, -1)]
  ] as const)("moves an event by %i %s", (amount, unit, expected) => {
    expect(move(event(date(10, 1, 5)), amount, unit)).toEqual(alone(expected))
  })

  it("keeps the length in days, over months of other lengths", () => {
    expect(move(event(date(20, 0, 5), null, date(5, 1, 5)), 1, "months")).toEqual({
      dates: { startDate: date(20, 1, 5), endDate: date(7, 2, 5), repeat: null },
      isFitted: false
    })
    expect(move(event(date(4, 0, 5), null, date(4, 0, 5)), 1, "years")).toMatchObject({
      dates: { startDate: date(4, 0, 6), endDate: date(4, 0, 6) }
    })
  })

  it("takes the nearest day when the month is shorter, and says so", () => {
    expect(move(event(date(31, 2, 5)), -1, "months")).toEqual(alone(date(28, 1, 5), true))
    expect(move(event(date(31, 2, 5)), 1, "months")).toEqual(alone(date(30, 0, 6), true))
    expect(move(event(date(28, 1, 5)), 1, "months")).toEqual(alone(date(28, 2, 5)))
  })

  it("takes the nearest day for a leap day, in a year without it", () => {
    const leap = calendarFrame(months, [{ month: 1, days: 1, every: 4, offset: 0 }])

    expect(move(event(date(29, 1, 4)), 1, "years", leap)).toEqual(alone(date(28, 1, 5), true))
    expect(move(event(date(29, 1, 4)), 4, "years", leap)).toEqual(alone(date(29, 1, 8)))
  })

  it("counts extra days as days, and not as a month", () => {
    const extra = calendarFrame([
      { name: "Primo", days: 30, position: 0 },
      { name: "Feast", days: 2, position: 1, kind: "extra" },
      { name: "Secundo", days: 28, position: 2 }
    ])

    expect(move(event(date(30, 0, 5)), 3, "days", extra)).toEqual(alone(date(1, 2, 5)))
    expect(move(event(date(10, 0, 5)), 1, "months", extra)).toEqual(alone(date(10, 2, 5)))
    expect(move(event(date(1, 1, 5)), 1, "months", extra)).toEqual(alone(date(28, 2, 5), true))
    expect(move(event(date(1, 1, 5)), 1, "years", extra)).toEqual(alone(date(1, 1, 6)))
  })

  it("passes over the days an era removes, and stops at its last day", () => {
    const era: Era = {
      name: "Kings",
      acronym: "K",
      start: date(1, 0, 0),
      end: date(12, 1, 5),
      resetYears: false,
      endsYear: true
    }
    const cut = calendarFrame(months, [], [era])

    expect(move(event(date(12, 1, 5)), 1, "days", cut)).toEqual(alone(date(1, 0, 6)))
    expect(move(event(date(20, 0, 5)), 1, "months", cut)).toEqual(alone(date(12, 1, 5), true))
    expect(move(event(date(10, 1, 4), null, date(14, 1, 4)), 1, "years", cut)).toEqual({
      dates: { startDate: date(10, 1, 5), endDate: date(2, 0, 6), repeat: null },
      isFitted: false
    })
  })

  it("moves the last date of a repeat, and keeps its number of times", () => {
    const monthly: EventRepeat = { unit: "month", every: 2, until: date(31, 2, 7) }
    expect(move(event(date(5, 0, 5), monthly), 1, "months")).toEqual({
      dates: {
        startDate: date(5, 1, 5),
        endDate: null,
        repeat: { unit: "month", every: 2, until: date(30, 0, 8) }
      },
      isFitted: false
    })

    const counted: EventRepeat = { unit: "day", every: 3, count: 4 }
    expect(move(event(date(5, 0, 5), counted), 2, "days")).toMatchObject({
      dates: { startDate: date(7, 0, 5), repeat: counted }
    })
  })

  it("does not change the event it is given", () => {
    const given = event(date(5, 0, 5), { unit: "year", every: 1, until: date(5, 0, 9) })
    const copy = structuredClone(given)
    move(given, 1, "years")
    expect(given).toEqual(copy)
  })

  it("refuses an orphaned or broken event", () => {
    expect(move(event(date(1, -1, 5)), 1, "days")).toEqual({ issue: "month_out_of_year" })
    expect(move(event(date(29, 1, 5)), 1, "days")).toEqual({ issue: "day_out_of_month" })
    expect(move(event(date(5, 1, 5), null, date(4, 1, 5)), 1, "days")).toEqual({
      issue: "before_start"
    })
    const long = event(date(1, 0, 5), { unit: "day", every: 2 }, date(3, 0, 5))
    expect(move(long, 1, "days")).toEqual({ issue: "longer_than_interval" })
  })

  it("refuses a repeat that no longer fits once moved", () => {
    const extra = calendarFrame([
      { name: "Primo", days: 30, position: 0 },
      { name: "Feast", days: 2, position: 1, kind: "extra" }
    ])
    expect(move(event(date(30, 0, 5), { unit: "month", every: 1 }), 1, "days", extra)).toEqual({
      issue: "monthly_on_extra_days"
    })
  })

  it("refuses a date past the last year, whichever it is", () => {
    const last = { issue: "year_out_of_range" }

    expect(move(event(date(1, 0, YEAR_MAX)), 1, "years")).toEqual(last)
    expect(move(event(date(1, 0, -YEAR_MAX)), -1, "days")).toEqual(last)
    expect(move(event(date(31, 2, YEAR_MAX - 1), null, date(1, 0, YEAR_MAX)), 1, "years")).toEqual(
      last
    )
    const until: EventRepeat = { unit: "year", every: 1, until: date(1, 0, YEAR_MAX) }
    expect(move(event(date(1, 0, 5), until), 1, "years")).toEqual(last)
  })
})
