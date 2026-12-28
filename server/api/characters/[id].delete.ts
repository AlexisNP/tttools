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
      "L'identifiant du personnage est manquant ou mal renseigné."
    )
  }

  await removeCharacterPortraits(client, params.id)

  const { error } = await client.from("characters").delete().eq("id", params.id)
  if (error) throw unknownError()

  return null
})
