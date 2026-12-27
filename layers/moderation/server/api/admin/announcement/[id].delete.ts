import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"

const paramsSchema = z.object({
  id: z.coerce.number().int().positive()
})

export default defineEventHandler(async (event) => {
  await requireAnnouncer(event)
  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )
  if (paramsError) {
    throw validationError(
      schemaIssues(paramsError),
      "L'identifiant de l'annonce est manquant ou mal renseigné."
    )
  }

  const client = await serverSupabaseClient(event)
  const { error } = await client.from("announcements").delete().eq("id", params.id)

  if (error) throw unknownError()
  return { ok: true }
})
