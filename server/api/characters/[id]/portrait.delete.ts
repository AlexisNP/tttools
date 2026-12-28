import { serverSupabaseClient } from "#supabase/server"
import { CHARACTER_PORTRAIT_BUCKET } from "@@/models/Characters"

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

  await removeImages(client, CHARACTER_PORTRAIT_BUCKET, params.id)

  return { portraitPath: null }
})
