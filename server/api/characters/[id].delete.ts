import { serverSupabaseClient } from "#supabase/server"

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du personnage est manquant ou mal renseigné."
  )

  await removeCharacterPortraits(client, params.id)

  const { error } = await client.from("characters").delete().eq("id", params.id)
  if (error) throw unknownError()

  return null
})
