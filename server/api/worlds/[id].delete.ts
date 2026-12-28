import { serverSupabaseClient } from "#supabase/server"
import type { World } from "@@/models/World"

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du monde est manquant ou mal renseigné."
  )

  try {
    // Before the row: the storage policies look the world up, so they refuse once it is gone
    await Promise.all([
      removeWorldBanners(client, params.id),
      removeWorldPortraits(client, params.id)
    ])

    const { data, error } = await client
      .from("worlds")
      .delete()
      .eq("id", params.id)
      .maybeSingle<World>()

    if (error) throw error

    return data
  } catch {
    throw unknownError()
  }
})
