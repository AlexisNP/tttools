import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"
import type { CalendarMonth } from "@@/models/CalendarMonth"

const paramsSchema = z.object({
  id: z.coerce.number().positive().int()
})

/**
 * Deletes a month no event, era date or today is in (a validation error otherwise). Later months
 * move down one place: event dates, leap rules and eras follow them, and the month's own leap
 * rules go with it.
 * A month you cannot see answers 204, like a real deletion.
 */
export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )

  if (paramsError) {
    throw validationError(
      schemaIssues(paramsError),
      "L'identifiant du mois est manquant ou mal renseigné."
    )
  }

  const { data: month } = await client
    .from("calendar_months")
    .select(`${MONTH_FIELDS}, calendar_id`)
    .eq("id", params.id)
    .maybeSingle<CalendarMonth & { calendar_id: number }>()

  if (!month) return null

  const { months } = await storedCalendarMonths(client, month.calendar_id)
  await saveCalendarMonths(
    client,
    month.calendar_id,
    months.filter((m) => m.id !== params.id).map((m) => ({ ...m, position: null }))
  )

  return month
})
