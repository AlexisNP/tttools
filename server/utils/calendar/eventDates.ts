import type { SupabaseClient } from "@supabase/supabase-js"
import type { EventRepeat, RemovedMonths } from "@@/models/CalendarEvent"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { Era } from "@@/models/Era"
import type { LeapRule } from "@@/models/LeapRule"
import type { RPGDate } from "@@/models/Date"
import {
  calendarFrame,
  eventDateIssues,
  isOrphanedEvent,
  type CalendarFrame
} from "#shared/utils/calendar"

const EVENTS_PER_TURN = 20

export async function letOthersRun(index: number) {
  if (index && index % EVENTS_PER_TURN === 0) {
    await new Promise((resolve) => setImmediate(resolve))
  }
}

export async function calendarDateRules(client: SupabaseClient, calendarId: number) {
  const { data } = await client
    .from("calendars")
    .select(`weekdays, leapRules:leap_rules, eras, months:calendar_months (${MONTH_FIELDS})`)
    .eq("id", calendarId)
    .maybeSingle<{
      weekdays: string[] | null
      leapRules: LeapRule[]
      eras: Era[]
      months: CalendarMonth[]
    }>()
  if (!data?.months.length) return null
  return {
    frame: calendarFrame(data.months, data.leapRules, data.eras ?? []),
    weekLength: data.weekdays?.length ?? 0
  }
}

const messages = {
  month_out_of_year: "Ce mois n'existe pas dans ce calendrier.",
  day_out_of_month: "Ce jour n'existe pas dans ce mois.",
  after_year_end: "Ce jour n'existe pas, car une ère termine l'année plus tôt.",
  before_start: "La date de fin est avant la date de début.",
  longer_than_interval: "L'évènement dure plus longtemps que l'intervalle entre deux répétitions.",
  monthly_on_extra_days: "Les jours hors des mois ne peuvent pas se répéter tous les mois."
}

/**
 * Checks an event's dates (and repeat rule) against its calendar's months, leap rules and eras
 * (no date on a day an era removes), and throws a validation error
 * (same shape as schema errors: `data.errors[]` with `path` and `code`) when they do not fit.
 */
export async function assertValidEventDates(
  client: SupabaseClient,
  calendarId: number,
  event: { startDate: RPGDate; endDate?: RPGDate | null; repeat?: EventRepeat | null }
) {
  const calendar = await calendarDateRules(client, calendarId)

  // No months: the calendar does not exist or is not visible, and the write will be refused anyway
  if (!calendar) return

  const issues = eventDateIssues(event.startDate, event.endDate, calendar.frame, event.repeat)
  if (!issues.length) return

  throw validationError(
    issues.map((issue) => ({
      path: ["event", issue.field],
      code: issue.code,
      message: messages[issue.code]
    })),
    "Les dates de l'évènement ne correspondent pas au calendrier."
  )
}

/** An event as sent with a new calendar, as far as its dates go */
interface DatedEventInput {
  startDate: RPGDate
  endDate?: RPGDate | null
  repeat?: EventRepeat | null
  orphaned: boolean
  removedMonths?: RemovedMonths | null
}

/**
 * The events sent with a new calendar, each orphaned only when it says so (an imported file's
 * orphaned events) and its dates are indeed missing from the calendar sent, with the names of
 * the deleted months its dates were in. One whose dates exist again is a plain event; one with missing dates that does not say so is refused by
 * `assertValidCalendarEventDates`.
 */
export function withOrphans<T extends DatedEventInput>(frame: CalendarFrame, events: T[]): T[] {
  return events.map((event) => {
    const orphaned = event.orphaned && isOrphanedEvent(event, frame)
    return { ...event, orphaned, removedMonths: orphaned ? (event.removedMonths ?? null) : null }
  })
}

/**
 * Checks the events sent with a new calendar (a template's sample events, an imported file's)
 * against the months, leap rules and eras sent with it, before anything is stored: unlike
 * `assertValidEventDates`, there is no calendar to read yet. Orphaned events are left out (see
 * `withOrphans`). Issues point to the event by its index (`events.2.endDate`).
 */
export async function assertValidCalendarEventDates(
  frame: CalendarFrame,
  events: DatedEventInput[]
) {
  const issues: RequestIssue[] = []
  for (const [index, event] of events.entries()) {
    await letOthersRun(index)
    if (event.orphaned) continue

    for (const issue of eventDateIssues(event.startDate, event.endDate, frame, event.repeat)) {
      issues.push({
        path: ["events", index, issue.field],
        code: issue.code,
        message: messages[issue.code]
      })
    }
  }
  if (issues.length) {
    throw validationError(issues, "Les dates d'un évènement ne correspondent pas au calendrier.")
  }
}
