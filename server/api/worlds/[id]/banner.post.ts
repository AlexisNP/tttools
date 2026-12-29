import { serverSupabaseClient } from "#supabase/server"
import { WORLD_BANNER_BUCKET, worldBannerIssues, type World } from "@@/models/World"

/**
 * Sets a world's banner from the image sent as the `banner` field of a multipart body (the form
 * has shrunk it already).
 */
export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du monde est manquant ou mal renseigné."
  )

  const image = await readSentImage(event, "banner", worldBannerIssues, bannerIssuesError)

  return replaceImage(client, WORLD_BANNER_BUCKET, params.id, image, async (path) => {
    const { data, error } = await client
      .from("worlds")
      .update({ banner_path: path } as never)
      .eq("id", params.id)
      .select(WORLD_FIELDS)
      .single<World>()
    if (error) throw error
    return data
  })
})
