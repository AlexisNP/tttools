import type { SupabaseClient } from "@supabase/supabase-js"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { Era } from "@@/models/Era"
import type { LeapRule } from "@@/models/LeapRule"
import { calendarFrame, isOrphanedEvent } from "#shared/utils/calendar"

type DatedEvent = Pick<CalendarEvent, "startDate" | "endDate">

interface CalendarWithEvents {
  leapRules: LeapRule[]
  eras: Era[]
  months: CalendarMonth[]
  events: (DatedEvent & { id: number; orphaned: boolean })[]
}

/**
 * Marks a calendar's events orphaned, or no longer, as their dates exist in the calendar as it
 * is now. Run after its months, leap rules or eras change. Returns how many are orphaned.
 */
export async function refreshOrphanedEvents(
  client: SupabaseClient,
  calendarId: number
): Promise<number> {
  const { data, error } = await client
    .from("calendars")
    .select(
      `
      leapRules:leap_rules,
      eras,
      months:calendar_months (${MONTH_FIELDS}),
      events:calendar_events (id, startDate:start_date, endDate:end_date, orphaned)
    `
    )
    .eq("id", calendarId)
    .maybeSingle<CalendarWithEvents>()

  if (error || !data) {
    throw createError({
      cause: "Serveur",
      status: 500,
      fatal: false,
      message: "Impossible de vérifier les dates des évènements du calendrier."
    })
  }

  const frame = calendarFrame(data.months, data.leapRules, data.eras ?? [])
  const orphaned: number[] = []
  const found: number[] = []
  for (const event of data.events) {
    const isOrphaned = isOrphanedEvent(event, frame)
    if (isOrphaned) orphaned.push(event.id)
    if (isOrphaned !== event.orphaned) found.push(event.id)
  }

  const flag = found.filter((id) => orphaned.includes(id))
  const clear = found.filter((id) => !orphaned.includes(id))
  for (const [ids, value] of [
    [flag, true],
    [clear, false]
  ] as const) {
    if (!ids.length) continue
    const { error } = await client
      .from("calendar_events")
      .update({ orphaned: value } as never)
      .in("id", ids)
    if (error) {
      throw createError({
        cause: "Serveur",
        status: 500,
        fatal: false,
        message: "Impossible de mettre à jour les évènements orphelins du calendrier."
      })
    }
  }
  return orphaned.length
}
