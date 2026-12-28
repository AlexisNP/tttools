import { describe, expect, it } from "vitest"
import { rpgColors } from "@@/models/Color"
import type { RPGDate } from "@@/models/Date"
import { kitCalendar } from "~/kit/kitCalendar"

describe("kitCalendar", () => {
  const calendar = kitCalendar("en")

  it("has an id no stored calendar has, and truthy so the store takes it", () => {
    expect(calendar.id).toBe(-1)
    expect(calendar.world?.gmId).toBe("00000000-0000-0000-0000-000000000000")
  })

  it("gives its categories and events unique, truthy ids", () => {
    for (const list of [calendar.categories, calendar.events]) {
      const ids = list.map((item) => item.id)
      expect(ids.every(Boolean)).toBe(true)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  it("has an event in each app colour", () => {
    for (const color of rpgColors) {
      expect(calendar.events.some((event) => event.category?.color === color)).toBe(true)
    }
  })

  it("has an event of each kind", () => {
    const { events } = calendar
    expect(events.some((event) => !event.category)).toBe(true)
    expect(events.some((event) => event.hidden)).toBe(true)
    expect(events.some((event) => event.category?.hidden)).toBe(true)
    expect(events.some((event) => event.endDate)).toBe(true)
    expect(events.some((event) => event.repeat?.unit === "month")).toBe(true)
  })

  it("has a birth, a birthday and a death this month, and a private character", () => {
    const { today, characters } = calendar
    const isThisMonth = (date?: RPGDate | null) => date?.month === today!.month
    const births = characters!.filter(({ birth }) => isThisMonth(birth))
    expect(births.some(({ birth }) => birth!.year === today!.year)).toBe(true)
    expect(births.some(({ birth }) => birth!.year < today!.year)).toBe(true)
    expect(characters!.some(({ death }) => isThisMonth(death))).toBe(true)
    expect(characters!.some(({ hidden }) => hidden)).toBe(true)
  })

  it("files each event under one of its categories", () => {
    for (const event of calendar.events) {
      if (!event.category) continue
      expect(calendar.categories).toContainEqual(event.category)
    }
  })

  it("is the same in each language but for its names, and from one call to the next", () => {
    const french = kitCalendar("fr")
    const shape = (events: typeof calendar.events) =>
      events.map(({ id, startDate, endDate, category }) => ({
        id,
        startDate,
        endDate,
        category: category?.id
      }))

    expect(shape(french.events)).toEqual(shape(calendar.events))
    expect(french.today).toEqual(calendar.today)
    expect(french.name).not.toBe(calendar.name)
    expect(kitCalendar("en")).toEqual(calendar)
  })
})
