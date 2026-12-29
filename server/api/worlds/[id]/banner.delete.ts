import { serverSupabaseClient } from "#supabase/server"
import { WORLD_BANNER_BUCKET, type World } from "@@/models/World"

/**
 * Removes a world's banner: the world stops pointing to it, then its files are deleted. Only
 * the world's GM can update it (RLS), so for anyone else nothing changes and the answer is 500.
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

  try {
    const { data, error } = await client
      .from("worlds")
      .update({ banner_path: null } as never)
      .eq("id", params.id)
      .select(WORLD_FIELDS)
      .single<World>()

    if (error) throw error

    await removeImages(client, WORLD_BANNER_BUCKET, params.id)

    return data
  } catch {
    throw unknownError()
  }
})
