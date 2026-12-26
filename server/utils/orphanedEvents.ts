import type { SupabaseClient } from "@supabase/supabase-js"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { RPGDate } from "@@/models/Date"
import { isOrphanedEvent, type CalendarFrame } from "#shared/utils/calendar"

export type StoredEventDates = Pick<CalendarEvent, "startDate" | "endDate" | "repeat"> & {
  id: number
  orphaned: boolean
}

const EVENT_PAGE_SIZE = 1000

export async function storedEventDates(
  client: SupabaseClient,
  calendarId: number
): Promise<StoredEventDates[]> {
  const events: StoredEventDates[] = []
  let total = Infinity
  while (events.length < total) {
    const { data, count, error } = await client
      .from("calendar_events")
      .select(
        "id, startDate:start_date, endDate:end_date, repeat, orphaned",
        events.length ? {} : { count: "exact" }
      )
      .eq("calendar_id", calendarId)
      .gt("id", events.at(-1)?.id ?? 0)
      .order("id")
      .limit(EVENT_PAGE_SIZE)
      .overrideTypes<StoredEventDates[], { merge: false }>()
    if (error) {
      throw unknownError("Impossible de vérifier les dates des évènements du calendrier.")
    }
    if (!data.length) break
    events.push(...data)
    total = count ?? total
  }
  return events
}

export function orphanChanges(
  events: StoredEventDates[],
  newIndexOf: (oldIndex: number) => number | undefined,
  frame: CalendarFrame
) {
  const moved = (date: RPGDate): RPGDate => ({
    ...date,
    month: newIndexOf(Number(date.month)) ?? -1
  })

  const orphan: number[] = []
  const restore: number[] = []
  for (const { id, orphaned, startDate, endDate, repeat } of events) {
    const isOrphaned = isOrphanedEvent(
      {
        startDate: moved(startDate),
        endDate: endDate && moved(endDate),
        repeat: repeat && { ...repeat, until: repeat.until && moved(repeat.until) }
      },
      frame
    )
    if (isOrphaned && !orphaned) orphan.push(id)
    if (!isOrphaned && orphaned) restore.push(id)
  }
  return { orphan, restore }
}
