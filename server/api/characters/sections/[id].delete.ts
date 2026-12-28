import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"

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
      "L'identifiant de la section est manquant ou mal renseigné."
    )
  }

  const { error } = await client.from("character_sections").delete().eq("id", params.id)
  if (error) throw unknownError()

  return null
})
