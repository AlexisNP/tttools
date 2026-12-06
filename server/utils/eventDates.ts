import type { SupabaseClient } from "@supabase/supabase-js"
import type { EventRepeat } from "@@/models/CalendarEvent"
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

const messages = {
  month_out_of_year: "Ce mois n'existe pas dans ce calendrier.",
  day_out_of_month: "Ce jour n'existe pas dans ce mois.",
  after_year_end: "Ce jour n'existe pas : une ère termine l'année plus tôt.",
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
  const { data: calendar } = await client
    .from("calendars")
    .select(`leapRules:leap_rules, eras, months:calendar_months (${MONTH_FIELDS})`)
    .eq("id", calendarId)
    .maybeSingle<{ leapRules: LeapRule[]; eras: Era[]; months: CalendarMonth[] }>()

  // No months: the calendar does not exist or is not visible, and the write will be refused anyway
  if (!calendar?.months.length) return

  const issues = eventDateIssues(
    event.startDate,
    event.endDate,
    calendarFrame(calendar.months, calendar.leapRules, calendar.eras ?? []),
    event.repeat
  )
  if (!issues.length) return

  throw createError({
    cause: "Utilisateur",
    fatal: false,
    statusCode: 401,
    statusMessage: "Validation Error",
    message: "Les dates de l'évènement ne correspondent pas au calendrier.",
    data: {
      errors: issues.map((issue) => ({
        path: ["event", issue.field],
        code: issue.code,
        message: messages[issue.code]
      }))
    }
  })
}

/** An event as sent with a new calendar, as far as its dates go */
interface DatedEventInput {
  startDate: RPGDate
  endDate?: RPGDate | null
  repeat?: EventRepeat | null
  orphaned: boolean
}

/**
 * The events sent with a new calendar, each orphaned only when it says so (an imported file's
 * orphaned events) and its dates are indeed missing from the calendar sent. One whose dates
 * exist again is a plain event; one with missing dates that does not say so is refused by
 * `assertValidCalendarEventDates`.
 */
export function withOrphans<T extends DatedEventInput>(frame: CalendarFrame, events: T[]): T[] {
  return events.map((event) => ({
    ...event,
    orphaned:
      event.orphaned &&
      isOrphanedEvent({ startDate: event.startDate, endDate: event.endDate ?? undefined }, frame)
  }))
}

/**
 * Checks the events sent with a new calendar (a template's sample events, an imported file's)
 * against the months, leap rules and eras sent with it, before anything is stored: unlike
 * `assertValidEventDates`, there is no calendar to read yet. Orphaned events are left out (see
 * `withOrphans`). Issues point to the event by its index (`events.2.endDate`).
 */
export function assertValidCalendarEventDates(frame: CalendarFrame, events: DatedEventInput[]) {
  const issues = events.flatMap((event, index) =>
    (event.orphaned
      ? []
      : eventDateIssues(event.startDate, event.endDate, frame, event.repeat)
    ).map((issue) => ({
      path: ["events", index, issue.field],
      code: issue.code,
      message: messages[issue.code]
    }))
  )
  if (issues.length) {
    throw validationError(issues, "Les dates d'un évènement ne correspondent pas au calendrier.")
  }
}
