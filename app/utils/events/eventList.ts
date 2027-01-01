import type { CalendarEvent } from "@@/models/CalendarEvent"
import { eventCategories, isPrivateEvent, type Category } from "@@/models/Category"
import { groupByCategory, type CategoryGroup } from "~/utils/category/categoryGroups"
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

export interface EventGroup extends Omit<CategoryGroup<CalendarEvent>, "key"> {
  key: "date" | CategoryGroup<CalendarEvent>["key"]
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
  const isInCategory = (event: CalendarEvent) => {
    const categories = eventCategories(event)
    return category === "none" ? !categories.length : categories.some(({ id }) => id === category)
  }

  return events
    .filter(
      ({ event, text }) =>
        text.includes(searched) &&
        (category === "all" || isInCategory(event)) &&
        (visibility === "all" || isPrivateEvent(event) === (visibility === "hidden"))
    )
    .map(({ event }) => event)
}

export function groupEvents(
  events: CalendarEvent[],
  categories: Category[],
  order: EventListOrder
): EventGroup[] {
  if (order === "category") return groupByCategory(events, categories, eventCategories)
  if (!events.length) return []
  return [{ key: "date", category: null, total: events.length, items: events }]
}
