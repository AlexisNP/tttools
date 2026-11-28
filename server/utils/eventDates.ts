import type { SupabaseClient } from "@supabase/supabase-js"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import { eventDateIssues, sortMonths } from "#shared/utils/calendarDate"

const messages = {
  month_out_of_year: "Ce mois n'existe pas dans ce calendrier.",
  day_out_of_month: "Ce jour n'existe pas dans ce mois.",
  before_start: "La date de fin est avant la date de début."
}

/**
 * Checks an event's dates against its calendar's months, and throws a validation error
 * (same shape as schema errors: `data.errors[]` with `path` and `code`) when they do not fit.
 */
export async function assertValidEventDates(
  client: SupabaseClient,
  calendarId: number,
  event: { startDate: RPGDate; endDate?: RPGDate | null }
) {
  const { data: months } = await client
    .from("calendar_months")
    .select("name, days, position")
    .eq("calendar_id", calendarId)

  // No months: the calendar does not exist or is not visible, and the write will be refused anyway
  if (!months?.length) return

  const issues = eventDateIssues(
    event.startDate,
    event.endDate,
    sortMonths(months as CalendarMonth[])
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
