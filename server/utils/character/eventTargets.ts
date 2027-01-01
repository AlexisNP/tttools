import type { SupabaseClient } from "@supabase/supabase-js"
import type { Calendar } from "@@/models/CalendarConfig"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { isPrivateEvent } from "@@/models/Category"
import type { EventSearchPage, RelationshipTarget } from "@@/models/Relationships"
import { compareRPGDates } from "#shared/utils/calendar"

export const TARGET_EVENT_FIELDS = `
  id,
  title,
  hidden,
  startDate:start_date,
  repeat,
  orphaned,
  removedMonths:removed_months,
  moderation,
  category:calendar_event_categories!calendar_events_category_fkey (${CATEGORY_FIELDS}),
  categoryLinks:calendar_event_categories_links (secret, category:calendar_event_categories (${CATEGORY_FIELDS})),
  calendar:calendars (id, shortId:short_id, name, state, moderation)
`

export type StoredTargetEvent = Pick<
  CalendarEvent,
  | "title"
  | "hidden"
  | "startDate"
  | "repeat"
  | "orphaned"
  | "removedMonths"
  | "moderation"
  | "category"
> &
  Pick<StoredEvent, "categoryLinks"> & {
    id: number
    calendar:
      (Pick<Calendar, "name" | "state" | "moderation"> & { id: number; shortId: string }) | null
  }

export type DateWriters = Map<number, WriteDate>

export function readEventDateWriters(
  client: SupabaseClient,
  targets: { event?: StoredTargetEvent | null }[]
): Promise<DateWriters> {
  return readDateWriters(
    client,
    targets.flatMap(({ event }) => event?.calendar?.id ?? [])
  )
}

const SEARCH_PAGE_SIZE = 50

function compareTargetEvents(a: StoredTargetEvent, b: StoredTargetEvent): number {
  return (
    (a.calendar?.id ?? 0) - (b.calendar?.id ?? 0) ||
    compareRPGDates(a.startDate, b.startDate) ||
    a.id - b.id
  )
}

export async function searchEventTargets(
  client: SupabaseClient,
  worldId: number,
  { search, page }: { search: string; page: number }
): Promise<EventSearchPage> {
  const [{ data, error }, { count, error: countError }] = await Promise.all([
    client
      .rpc("search_world_events", {
        target_world: worldId,
        words: search,
        page_start: (page - 1) * SEARCH_PAGE_SIZE,
        page_size: SEARCH_PAGE_SIZE + 1
      })
      .select(TARGET_EVENT_FIELDS)
      .overrideTypes<StoredTargetEvent[], { merge: false }>(),
    client.from("calendars").select("id", { count: "exact", head: true }).eq("world_id", worldId)
  ])
  if (error || countError) throw unknownError()

  const found = data.toSorted(compareTargetEvents).slice(0, SEARCH_PAGE_SIZE)
  const writers = await readEventDateWriters(
    client,
    found.map((event) => ({ event }))
  )
  return {
    data: found.flatMap((event) => toEventTarget(event, writers) ?? []),
    hasMore: data.length > SEARCH_PAGE_SIZE,
    hasSeveralCalendars: found.length > 0 && (count ?? 0) > 1
  }
}

export function toEventTarget(
  stored: StoredTargetEvent,
  writers: DateWriters
): RelationshipTarget | null {
  const { id, title, startDate, repeat, orphaned, removedMonths, calendar } = stored
  const writeDate = calendar && writers.get(calendar.id)
  if (!writeDate) return null

  const event = toSentEvent(stored)
  const isUnseen =
    isPrivateEvent(event) ||
    Boolean(orphaned || event.moderation?.hiddenAt || calendar.moderation?.hiddenAt) ||
    calendar.state !== "published"
  return {
    type: "event",
    id,
    name: title,
    color: event.category?.color,
    isPrivate: isUnseen,
    event: {
      date: startDate,
      writtenDate: writeDate(startDate, removedMonths?.startDate),
      repeats: Boolean(repeat),
      isOrphaned: Boolean(orphaned),
      calendar: { id: calendar.id, shortId: calendar.shortId, name: calendar.name }
    }
  }
}
