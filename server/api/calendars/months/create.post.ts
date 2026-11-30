import { serverSupabaseClient } from "#supabase/server"
import { calendarMonthSchema, type CalendarMonth } from "@@/models/CalendarMonth"

/**
 * Adds a month to a calendar, at index `position` in calendar order (at the end without one).
 * Later months move up one place: event dates and leap rules follow them.
 */
export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)
  const { data: bodyData, error: schemaError } = await readValidatedBody(event, (body) =>
    calendarMonthSchema.safeParse(body)
  )

  if (schemaError || !bodyData.calendar_id) {
    throw createError({
      cause: "Utilisateur",
      fatal: false,
      message: "Le schéma de la requête n'est pas complet ou mal renseigné.",
      status: 401
    })
  }

  const calendarId = bodyData.calendar_id
  const { months } = await storedCalendarMonths(client, calendarId)
  const index = Math.min(Math.max(0, bodyData.position ?? months.length), months.length)
  const listed: MonthInput[] = months.map(unpositioned)
  listed.splice(index, 0, { ...bodyData, id: null, position: null })

  await saveCalendarMonths(client, calendarId, listed)

  const { data, error } = await client
    .from("calendar_months")
    .select(MONTH_FIELDS)
    .eq("calendar_id", calendarId)
    .eq("position", index)
    .single<CalendarMonth>()

  if (error) {
    throw createError({
      cause: "Serveur",
      status: 500,
      fatal: false,
      message: "Une erreur inconnue est survenue."
    })
  }
  return data
})

/** Months listed in calendar order: their list order is their order */
function unpositioned<T extends { position?: number | null }>(month: T): T {
  return { ...month, position: null }
}
