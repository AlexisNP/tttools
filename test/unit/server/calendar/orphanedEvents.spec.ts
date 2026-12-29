import { describe, expect, it } from "vitest"
import { calendarFrame } from "#shared/utils/calendar"
import type { RPGDate } from "@@/models/Date"
import { orphanChanges, type StoredEventDates } from "@@/server/utils/calendar/orphanedEvents"

const date = (day: number, month: number): RPGDate => ({ day, month, year: 1 })
const event = (id: number, startDate: RPGDate, extra = {}): StoredEventDates => ({
  id,
  startDate,
  orphaned: false,
  ...extra
})

describe("orphanChanges", () => {
  const frame = calendarFrame([
    { name: "Secundo", days: 28, position: 0 },
    { name: "Primo", days: 30, position: 1 }
  ])
  const newIndexOf = (oldIndex: number) => [1, 0][oldIndex]
  const changes = (events: StoredEventDates[]) => orphanChanges(events, newIndexOf, frame)

  it("reads each date in its month's new place", () => {
    expect(changes([event(1, date(30, 0)), event(2, date(30, 1))])).toEqual({
      orphan: [2],
      restore: []
    })
  })

  it("orphans an event with any date in a deleted month", () => {
    expect(
      changes([
        event(1, date(1, 2)),
        event(2, date(1, 0), { endDate: date(1, 2) }),
        event(3, date(1, 0), { repeat: { unit: "year", every: 1, until: date(1, 2) } }),
        event(4, date(1, -1))
      ]).orphan
    ).toEqual([1, 2, 3, 4])
  })

  it("restores the events whose dates exist again, and leaves the others alone", () => {
    expect(
      changes([
        event(1, date(30, 0), { orphaned: true }),
        event(2, date(1, -1), { orphaned: true }),
        event(3, date(1, 0), { endDate: null, repeat: null })
      ])
    ).toEqual({ orphan: [], restore: [1] })
  })
})
