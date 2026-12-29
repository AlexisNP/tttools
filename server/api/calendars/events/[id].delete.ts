import { serverSupabaseClient } from "#supabase/server"
import type { CalendarEvent } from "@@/models/CalendarEvent"

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant de l'évènement est manquant ou mal renseigné."
  )

  try {
    const { data, error } = await client
      .from("calendar_events")
      .delete()
      .eq("id", params.id)
      .maybeSingle<CalendarEvent>()

    if (error) throw error

    return data
  } catch {
    throw unknownError()
  }
})
