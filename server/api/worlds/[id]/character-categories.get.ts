import { serverSupabaseClient } from "#supabase/server"

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du monde est manquant ou mal renseigné."
  )

  const client = await serverSupabaseClient(event)
  return { data: await characterCategories(client, params.id) }
})
