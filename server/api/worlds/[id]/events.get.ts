import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"

const querySchema = z.object({
  search: z.string().default(""),
  page: z.coerce.number().int().min(1).max(10_000).default(1)
})

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du monde est manquant ou mal renseigné."
  )
  const { data: query, error } = await getValidatedQuery(event, querySchema.safeParse)
  if (error) throw validationError(schemaIssues(error), "La recherche est mal renseignée.")

  return searchEventTargets(await serverSupabaseClient(event), params.id, query)
})
