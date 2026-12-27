import { describe, expect, it } from "vitest"
import type { ReportDetail, ReportOnItem } from "@@/models/Moderation"
import {
  bareDate,
  changedSince,
  characterBareDate,
  detailCalendar,
  detailName,
  detailWorld,
  firstReport
} from "#layers/moderation/app/utils/reportDetail"

const owner = { username: "velmaster" }
const world = { id: 7, name: "Vel", gmId: "gm", owner }
const calendar = {
  id: 3,
  shortId: "abc",
  name: "Annales de Vel",
  months: [
    { name: "Secundo", position: 1 },
    { name: "Primo", position: 0 }
  ],
  world
}

function report(id: number, createdAt: string): ReportOnItem {
  return {
    id,
    target: "event",
    targetId: 9,
    reason: "spam",
    details: null,
    status: "open",
    createdAt,
    snapshot: { title: `Snapshot ${id}` },
    resolvedAt: null,
    reporter: null
  }
}

const eventDetail: ReportDetail = {
  target: "event",
  targetId: 9,
  item: {
    id: 9,
    title: "Cheap keys",
    startDate: { day: 3, month: 1, year: 5 },
    updatedAt: "2026-12-18T10:00:00Z",
    calendar
  },
  reports: [report(2, "2026-12-19T10:00:00Z"), report(1, "2026-12-17T10:00:00Z")],
  history: []
}

describe("report detail helpers", () => {
  it("finds the world and calendar of what was reported", () => {
    expect(detailWorld(eventDetail)).toBe(world)
    expect(detailCalendar(eventDetail)).toBe(calendar)

    const calendarDetail = { ...eventDetail, target: "calendar" as const, item: calendar }
    expect(detailWorld(calendarDetail)).toBe(world)
    expect(detailCalendar(calendarDetail)).toBe(calendar)

    const worldDetail = { ...eventDetail, target: "world" as const, item: world }
    expect(detailWorld(worldDetail)).toBe(world)
    expect(detailCalendar(worldDetail)).toBeNull()

    const characterDetail: ReportDetail = {
      ...eventDetail,
      target: "character",
      item: {
        id: 9,
        shortId: "ysolde",
        name: "Ysolde",
        hidden: false,
        sections: [],
        calendar,
        world
      }
    }
    expect(detailWorld(characterDetail)).toBe(world)
    expect(detailCalendar(characterDetail)).toBeNull()
  })

  it("names the item, or a deleted one by its latest snapshot", () => {
    expect(detailName(eventDetail)).toBe("Cheap keys")
    expect(detailName({ ...eventDetail, item: null })).toBe("Snapshot 2")
    expect(detailName({ ...eventDetail, item: null, reports: [] })).toBeUndefined()
  })

  it("takes the oldest report as the first, the list coming newest first", () => {
    expect(firstReport(eventDetail)?.id).toBe(1)
  })

  it("tells whether the item changed after a date", () => {
    expect(changedSince(eventDetail, "2026-12-17T10:00:00Z")).toBe(true)
    expect(changedSince(eventDetail, "2026-12-19T10:00:00Z")).toBe(false)
    expect(changedSince({ ...eventDetail, item: null }, "2026-12-17T10:00:00Z")).toBe(false)
  })

  it("writes a date with the calendar's months in order", () => {
    expect(bareDate({ day: 3, month: 1, year: 5 }, calendar.months)).toBe("3 Secundo 5")
    expect(bareDate({ day: 3, month: 4, year: 5 }, calendar.months)).toBe("3 ? 5")
  })

  it("writes a character's date, or its year when that is all there is to show", () => {
    expect(characterBareDate({ day: 3, month: 1, year: -5 }, calendar.months)).toBe("3 Secundo -5")
    expect(characterBareDate({ day: 1, month: -1, year: 5 }, calendar.months)).toBe("5")
    expect(characterBareDate({ day: 3, month: 1, year: 5 }, undefined)).toBe("5")
    expect(characterBareDate({ day: 3, month: 1, year: 5 }, [])).toBe("5")
  })
})
