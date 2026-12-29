import type { CalendarEvent } from "@@/models/CalendarEvent"
import { isPrivateEvent, sortCategories, type Category } from "@@/models/Category"
import { htmlToSearchText, toSearchText } from "~/utils/text/search"

export const EVENTS_PER_PAGE = 50

export type EventListOrder = "category" | "date"

export interface EventListFilters {
  query: string
  category: "all" | "none" | number
  visibility: "all" | "public" | "hidden"
}

export interface SearchableEvent {
  event: CalendarEvent
  text: string
}

export interface EventGroup {
  key: "date" | "none" | number
  category: Category | null
  total: number
  events: CalendarEvent[]
}

export function searchableEvents(events: CalendarEvent[]): SearchableEvent[] {
  return events.map((event) => ({
    event,
    text: [
      toSearchText(event.title),
      htmlToSearchText(event.description ?? ""),
      toSearchText(event.location ?? "")
    ].join("\n")
  }))
}

export function filterEvents(
  events: SearchableEvent[],
  { query, category, visibility }: EventListFilters
): CalendarEvent[] {
  const searched = toSearchText(query)

  return events
    .filter(
      ({ event, text }) =>
        text.includes(searched) &&
        (category === "all" || (event.category?.id ?? "none") === category) &&
        (visibility === "all" || isPrivateEvent(event) === (visibility === "hidden"))
    )
    .map(({ event }) => event)
}

export function groupEvents(
  events: CalendarEvent[],
  categories: Category[],
  order: EventListOrder
): EventGroup[] {
  if (order === "date") {
    return events.length ? [{ key: "date", category: null, total: events.length, events }] : []
  }

  const byCategory = Map.groupBy(events, (event) => event.category?.id ?? "none")
  const groups = [
    { key: "none" as const, category: null },
    ...sortCategories(categories).flatMap((category) =>
      category.id === undefined ? [] : [{ key: category.id, category }]
    )
  ]

  return groups.flatMap(({ key, category }) => {
    const grouped = byCategory.get(key)
    return grouped ? [{ key, category, total: grouped.length, events: grouped }] : []
  })
}

export function pageOfGroups(groups: EventGroup[], page: number, size: number): EventGroup[] {
  const from = (page - 1) * size
  let position = 0

  return groups.flatMap((group) => {
    const start = Math.max(from - position, 0)
    const end = from + size - position
    position += group.events.length

    const events = end > 0 ? group.events.slice(start, end) : []
    return events.length ? [{ ...group, events }] : []
  })
}
