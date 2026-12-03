import type { SupabaseClient } from "@supabase/supabase-js"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { Era } from "@@/models/Era"
import type { LeapRule } from "@@/models/LeapRule"
import { calendarFrame, eventDateIssues, type CalendarFrame } from "#shared/utils/calendar"

/** Date issues meaning a date is not one of the calendar's (any longer) */
const MISSING_DATE_CODES = new Set(["month_out_of_year", "day_out_of_month", "after_year_end"])

type DatedEvent = Pick<CalendarEvent, "startDate" | "endDate" | "repeat">

/**
 * Whether an event is orphaned: its start or end date no longer exists in its calendar (a day
 * an era ending its year early removes, a leap day its rule no longer gives…). A repeat's last
 * date does not count: the series still has its occurrences, and ends where that date would be.
 */
export function isOrphanedEvent(event: DatedEvent, frame: CalendarFrame): boolean {
  return eventDateIssues(event.startDate, event.endDate, frame, event.repeat).some(
    (issue) => issue.field !== "repeatUntil" && MISSING_DATE_CODES.has(issue.code)
  )
}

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
      events:calendar_events (id, startDate:start_date, endDate:end_date, repeat, orphaned)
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
