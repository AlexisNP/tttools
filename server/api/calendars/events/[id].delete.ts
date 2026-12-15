import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"
import type { CalendarEvent } from "@@/models/CalendarEvent"

const paramsSchema = z.object({
  id: z.coerce.number().positive().int()
})

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)

  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )

  if (paramsError) {
    throw validationError(
      schemaIssues(paramsError),
      "L'identifiant de l'évènement est manquant ou mal renseigné."
    )
  }

  try {
    const { data, error } = await client
      .from("calendar_events")
      .delete()
      .eq("id", params.id)
      .maybeSingle<CalendarEvent>()

    if (error) throw error

    return data
  } catch (err) {
    throw createError({
      cause: "Serveur",
      status: 500,
      fatal: false,
      message: "Une erreur inconnue est survenue."
    })
  }
})
