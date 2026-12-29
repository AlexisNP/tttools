import { serverSupabaseClient } from "#supabase/server"
import type { Calendar } from "@@/models/CalendarConfig"

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du calendrier est manquant ou mal renseigné."
  )

  try {
    const { data, error } = await client
      .from("calendars")
      .delete()
      .eq("id", params.id)
      .maybeSingle<Calendar>()

    if (error) throw error

    return data
  } catch {
    throw unknownError()
  }
})
