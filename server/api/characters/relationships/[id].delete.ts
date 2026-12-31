import { serverSupabaseClient } from "#supabase/server"

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant de la relation est manquant ou mal renseigné."
  )

  const { error } = await client.from("character_relationships").delete().eq("id", params.id)
  if (error) throw unknownError()

  return null
})
