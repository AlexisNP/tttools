import type { CalendarEvent } from "@@/models/CalendarEvent"
import { isPrivateEvent, type Category } from "@@/models/Category"
import { groupByCategory, pageOfGroups } from "~/utils/calendar/categoryGroups"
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

  return groupByCategory(events, categories).map(({ items, ...group }) => ({
    ...group,
    events: items
  }))
}

export function pageOfEventGroups(groups: EventGroup[], page: number, size: number): EventGroup[] {
  return pageOfGroups(
    groups.map(({ events, ...group }) => ({ ...group, items: events })),
    page,
    size
  ).map(({ items, ...group }) => ({ ...group, events: items }))
}
