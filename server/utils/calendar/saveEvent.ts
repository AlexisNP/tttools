import type { SupabaseClient } from "@supabase/supabase-js"
import {
  EVENT_CATEGORIES_MAX,
  type CalendarEvent,
  type PostEventRequest
} from "@@/models/CalendarEvent"

export const TOO_MANY_EVENT_CATEGORIES = `Un évènement a au plus ${EVENT_CATEGORIES_MAX} catégories.`

const SAVE_ERRORS = issuesByCode(["event", "categoryIds"], {
  unknown_category: "Une de ces catégories n'est pas dans ce calendrier.",
  too_many_event_categories: TOO_MANY_EVENT_CATEGORIES
})

export async function saveEvent(
  client: SupabaseClient,
  { event, calendarId }: PostEventRequest,
  eventId: number | null = null
): Promise<CalendarEvent> {
  const { category, ...details } = event
  const { data: id, error } = await client.rpc("save_calendar_event", {
    target_calendar: calendarId,
    details: { ...details, ...(category !== undefined && { category: category?.id ?? null }) },
    target_event: eventId
  })
  if (error) {
    const issue = SAVE_ERRORS[error.message]
    throw issue
      ? validationError([issue], "L'évènement n'a pas pu être enregistré.")
      : writeError(error)
  }

  const { data, error: readError } = await client
    .from("calendar_events")
    .select(EVENT_FIELDS)
    .eq("id", id)
    .single<StoredEvent>()
  if (readError) throw unknownError()
  return toSentEvent(data)
}
