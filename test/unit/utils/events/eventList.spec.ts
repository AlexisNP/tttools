import { describe, expect, it } from "vitest"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { Category } from "@@/models/Category"
import { pageOfGroups } from "~/utils/category/categoryGroups"
import {
  filterEvents,
  groupEvents,
  searchableEvents,
  type EventListFilters
} from "~/utils/events/eventList"

const wars: Category = { id: 1, name: "Wars" }
const secrets: Category = { id: 2, name: "secrets", hidden: true }
const empty: Category = { id: 3, name: "Empty" }
const categories = [wars, secrets, empty]

const event = (id: number, extra: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id,
  title: `Event ${id}`,
  startDate: { day: id, month: 0, year: 1 },
  ...extra
})
const events = [
  event(1, { title: "Siège du donjon", category: wars, location: "Harrow Keep" }),
  event(2, { description: "<p>Forty <strong>mu</strong>les</p>" }),
  event(3, { category: secrets }),
  event(4, { hidden: true, category: null }),
  event(5, { category: wars, hidden: true })
]

const several = [
  event(1, { category: wars, secondaryCategories: [empty, { ...secrets, secret: true }] }),
  event(2, { category: null, secondaryCategories: [{ ...secrets, secret: true }] }),
  event(3, { category: null, secondaryCategories: [] })
]

const ids = (list: CalendarEvent[]) => list.map(({ id }) => id)

describe("filterEvents", () => {
  const filter = (filters: Partial<EventListFilters> = {}) =>
    ids(
      filterEvents(searchableEvents(events), {
        query: "",
        category: "all",
        visibility: "all",
        ...filters
      })
    )

  it("keeps every event, in order, without filters", () => {
    expect(filter()).toEqual([1, 2, 3, 4, 5])
    expect(filter({ query: "  " })).toEqual([1, 2, 3, 4, 5])
  })

  it("searches the title, the description and the place, ignoring case and accents", () => {
    expect(filter({ query: "SIEGE" })).toEqual([1])
    expect(filter({ query: "forty" })).toEqual([2])
    expect(filter({ query: "harrow keep" })).toEqual([1])
    expect(filter({ query: "strong" })).toEqual([])
    expect(filter({ query: "donjon harrow" })).toEqual([])
  })

  it("keeps one category, or the events without one", () => {
    expect(filter({ category: 1 })).toEqual([1, 5])
    expect(filter({ category: "none" })).toEqual([2, 4])
    expect(filter({ category: 3 })).toEqual([])
  })

  it("counts an event of a hidden category as hidden", () => {
    expect(filter({ visibility: "hidden" })).toEqual([3, 4, 5])
    expect(filter({ visibility: "public" })).toEqual([1, 2])
  })

  it("applies every filter at once", () => {
    expect(filter({ query: "event", category: 1, visibility: "hidden" })).toEqual([5])
  })

  it("finds an event by any of its categories, secret ones included", () => {
    const filtered = (category: EventListFilters["category"]) =>
      ids(filterEvents(searchableEvents(several), { query: "", category, visibility: "all" }))
    expect(filtered(1)).toEqual([1])
    expect(filtered(2)).toEqual([1, 2])
    expect(filtered(3)).toEqual([1])
    expect(filtered("none")).toEqual([3])
  })
})

describe("groupEvents", () => {
  it("puts events without a category first, then each category by name", () => {
    expect(
      groupEvents(events, categories, "category").map(({ key, category, total, items }) => [
        key,
        category?.name,
        total,
        ids(items)
      ])
    ).toEqual([
      ["none", undefined, 2, [2, 4]],
      [2, "secrets", 1, [3]],
      [1, "Wars", 2, [1, 5]]
    ])
  })

  it("puts an event in the group of each of its categories", () => {
    const grouped = (order: "category" | "date") =>
      groupEvents(several, categories, order).map(({ key, total, items }) => [
        key,
        total,
        ids(items)
      ])
    expect(grouped("category")).toEqual([
      ["none", 1, [3]],
      [3, 1, [1]],
      [2, 2, [1, 2]],
      [1, 1, [1]]
    ])
    expect(grouped("date")).toEqual([["date", 3, [1, 2, 3]]])
  })

  it("makes a single group by date, in the order given", () => {
    const groups = groupEvents(events, categories, "date")

    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({ key: "date", category: null, total: 5 })
    expect(ids(groups[0]!.items)).toEqual([1, 2, 3, 4, 5])
  })

  it("makes no group without events", () => {
    expect(groupEvents([], categories, "category")).toEqual([])
    expect(groupEvents([], categories, "date")).toEqual([])
  })
})

describe("pageOfGroups", () => {
  const page = (number: number, order: "category" | "date" = "category", size = 2) =>
    pageOfGroups(groupEvents(events, categories, order), number, size).map(
      ({ key, total, items }) => [key, total, ids(items)]
    )

  it("cuts the groups into pages, a group cut in two keeping its total", () => {
    expect(page(1)).toEqual([["none", 2, [2, 4]]])
    expect(page(2)).toEqual([
      [2, 1, [3]],
      [1, 2, [1]]
    ])
    expect(page(3)).toEqual([[1, 2, [5]]])
    expect(page(4)).toEqual([])
  })

  it("cuts the list by date the same way", () => {
    expect(page(2, "date")).toEqual([["date", 5, [3, 4]]])
    expect(page(1, "date", 50)).toEqual([["date", 5, [1, 2, 3, 4, 5]]])
  })
})
