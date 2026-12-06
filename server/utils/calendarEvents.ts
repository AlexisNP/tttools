import type { SupabaseClient } from "@supabase/supabase-js"
import type { calendarEventInputSchema } from "@@/models/CalendarEvent"
import type { z } from "zod"

/** An event as sent with a new calendar: its category is an index in the calendar's categories */
type NewCalendarEvent = z.output<typeof calendarEventInputSchema>

/**
 * Adds the events sent with a new calendar (a template's sample events), once its categories are
 * saved. The request schema has checked each category index, and the route their dates.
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
  if (events.some((event) => event.category != null)) {
    const { data, error } = await client
      .from("calendar_event_categories")
      .select("id, name")
      .eq("calendar_id", calendarId)
      .returns<{ id: number; name: string }[]>()
    if (error) throw unknownError()
    categoryIds = new Map(data.map((category) => [categoryKey(category.name), category.id]))
  }

  const rows = events.map((event) => {
    const category = event.category == null ? null : categories[event.category]
    const categoryId = category ? categoryIds.get(categoryKey(category.name)) : null
    // Saved a moment ago: a missing one means the save went wrong
    if (category && !categoryId) throw unknownError()

    return {
      title: event.title,
      description: event.description ?? null,
      location: event.location ?? null,
      start_date: event.startDate,
      end_date: event.endDate ?? null,
      hidden: event.hidden,
      repeat: event.repeat ?? null,
      category: categoryId ?? null,
      calendar_id: calendarId
    }
  })

  const { error } = await client.from("calendar_events").insert(rows as never)
  if (error) throw unknownError()
}
