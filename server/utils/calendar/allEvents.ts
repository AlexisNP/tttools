import type { SupabaseClient } from "@supabase/supabase-js"
import type { Calendar } from "@@/models/CalendarConfig"

/** Events read per request: no more than PostgREST's `max_rows` gives (1000 by default) */
const EVENT_PAGE_SIZE = 1000

export type StoredFullCalendar = Omit<Calendar, "events"> & { events: StoredEvent[] }

/**
 * A calendar read in full, with all its events. PostgREST cuts embedded lists to `max_rows`
 * too, so a calendar with more events than that comes with only some of them: its events are
 * then read again, page by page. Its event count (`eventNb`, an aggregate, not cut) tells.
 */
export async function withAllEvents(
  client: SupabaseClient,
  calendar: StoredFullCalendar
): Promise<Calendar> {
  const count = calendar.eventNb?.[0]?.count ?? 0
  if (!calendar.id || calendar.events.length >= count) {
    return { ...calendar, events: calendar.events.map(toSentEvent) }
  }

  const events: StoredEvent[] = []
  while (events.length < count) {
    const { data, error } = await client
      .from("calendar_events")
      .select(EVENT_FIELDS)
      .eq("calendar_id", calendar.id)
      .order("id")
      .range(events.length, events.length + EVENT_PAGE_SIZE - 1)
      .overrideTypes<StoredEvent[], { merge: false }>()
    if (error) throw unknownError()
    // A server giving fewer rows per page is read further on; none left ends it
    if (!data.length) break
    events.push(...data)
  }

  return { ...calendar, events: events.map(toSentEvent) }
}
