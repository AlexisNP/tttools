import type { SupabaseClient } from "@supabase/supabase-js"
import type { calendarEventInputSchema } from "@@/models/CalendarEvent"
import type { z } from "zod"

/** An event as sent with a new calendar: its categories are indexes in the calendar's categories */
type NewCalendarEvent = z.output<typeof calendarEventInputSchema>

/** Events inserted per request, to keep each one small whatever the number of events */
const EVENT_BATCH_SIZE = 500

/**
 * Adds the events sent with a new calendar (a template's sample events, an imported file's), once
 * its categories are saved. The request schema has checked each category index, and the route
 * their dates (and which are orphaned, see `withOrphans`). On an error, the events already added
 * stay: the route deletes the calendar, and its events with it.
 *
 * The categories function returns no ids: they are read back by name, which is unique in a
 * calendar (ignoring case, trimmed by the schema).
 */
export async function saveCalendarEvents(
  client: SupabaseClient,
  calendarId: number,
  events: NewCalendarEvent[],
  categories: { name: string }[]
) {
  const categoryKey = (name: string) => name.trim().toLowerCase()

  let categoryIds = new Map<string, number>()
  if (events.some((event) => event.category != null || event.otherCategories?.length)) {
    const { data, error } = await client
      .from("calendar_event_categories")
      .select("id, name")
      .eq("calendar_id", calendarId)
      .returns<{ id: number; name: string }[]>()
    if (error) throw unknownError()
    categoryIds = new Map(data.map((category) => [categoryKey(category.name), category.id]))
  }

  const categoryIdOf = (index: number): number => {
    const id = categoryIds.get(categoryKey(categories[index]?.name ?? ""))
    // Saved a moment ago: a missing one means the save went wrong
    if (!id) throw unknownError()
    return id
  }

  const rows = events.map((event) => ({
    title: event.title,
    description: event.description ?? null,
    location: event.location ?? null,
    start_date: event.startDate,
    end_date: event.endDate ?? null,
    hidden: event.hidden,
    repeat: event.repeat ?? null,
    category: event.category == null ? null : categoryIdOf(event.category),
    wiki: event.wiki ?? null,
    orphaned: event.orphaned,
    removed_months: event.removedMonths ?? null,
    calendar_id: calendarId
  }))

  for (let start = 0; start < rows.length; start += EVENT_BATCH_SIZE) {
    const batch = rows.slice(start, start + EVENT_BATCH_SIZE)
    const { data, error } = await client
      .from("calendar_events")
      .insert(batch as never)
      .select("id")
      .returns<{ id: number }[]>()
    if (error || data.length !== batch.length) throw unknownError()

    const eventIds = data.map(({ id }) => id).sort((a, b) => a - b)
    const links = eventIds.flatMap((eventId, index) =>
      (events[start + index]?.otherCategories ?? []).map(({ category, secret }) => ({
        calendar_event_id: eventId,
        calendar_event_category_id: categoryIdOf(category),
        secret: !!secret
      }))
    )
    if (!links.length) continue
    const { error: linksError } = await client
      .from("calendar_event_categories_links")
      .insert(links as never)
    if (linksError) throw unknownError()
  }
}
