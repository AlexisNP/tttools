import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"
import { calendarMonthSchema, type CalendarMonth } from "@@/models/CalendarMonth"

const paramsSchema = z.object({
  id: z.coerce.number().positive().int()
})

/**
 * Changes a month (name, days, kind, whether it is in the week), and moves it to index
 * `position` in calendar order when one is given. Event dates and leap rules follow the months
 * that move. A month stays in its calendar.
 */
export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)

  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )
  const { data: bodyData, error: bodyError } = await readValidatedBody(event, (body) =>
    calendarMonthSchema.safeParse(body)
  )

  if (paramsError) {
    throw createError({
      cause: "Utilisateur",
      fatal: false,
      message: "L'identifiant du mois est manquant ou mal renseigné.",
      status: 401
    })
  }

  if (bodyError) {
    throw createError({
      cause: "Utilisateur",
      fatal: false,
      message: "Le schéma de la requête n'est pas complet ou mal renseigné.",
      status: 401
    })
  }

  // A month stays in its calendar (answers 500 when the month is not visible)
  const { data: month } = await client
    .from("calendar_months")
    .select("calendar_id")
    .eq("id", params.id)
    .maybeSingle<{ calendar_id: number }>()
  if (!month) throw unknownMonthError()

  const { months } = await storedCalendarMonths(client, month.calendar_id)
  const from = months.findIndex((m) => m.id === params.id)
  // Listed in calendar order: their list order is their order
  const listed: MonthInput[] = months.map((m) => ({ ...m, position: null }))
  listed.splice(from, 1)
  const to = Math.min(Math.max(0, bodyData.position ?? from), listed.length)
  listed.splice(to, 0, { ...bodyData, id: params.id, position: null })

  await saveCalendarMonths(client, month.calendar_id, listed)

  const { data, error } = await client
    .from("calendar_months")
    .select(MONTH_FIELDS)
    .eq("id", params.id)
    .single<CalendarMonth>()

  if (error) throw unknownMonthError()
  return data
})

function unknownMonthError() {
  return createError({
    cause: "Serveur",
    status: 500,
    fatal: false,
    message: "Une erreur inconnue est survenue."
  })
}
