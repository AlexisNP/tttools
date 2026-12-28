import { serverSupabaseClient } from "#supabase/server"

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du personnage est manquant ou mal renseigné."
  )

  const { error } = await client
    .from("characters")
    .update({ portrait_path: null } as never)
    .eq("id", params.id)
    .select("id")
    .single()

  if (error) throw unknownError()

  await removeCharacterPortraits(client, params.id)

  return { portraitPath: null }
})
