import { serverSupabaseClient } from "#supabase/server"
import { CHARACTER_PORTRAIT_BUCKET, characterPortraitIssues } from "@@/models/Characters"

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du personnage est manquant ou mal renseigné."
  )

  const image = await readSentImage(event, "portrait", characterPortraitIssues, portraitIssuesError)

  return replaceImage(client, CHARACTER_PORTRAIT_BUCKET, params.id, image, async (path) => {
    const { error } = await client
      .from("characters")
      .update({ portrait_path: path } as never)
      .eq("id", params.id)
      .select("id")
      .single()
    if (error) throw error
    return { portraitPath: path }
  })
})
