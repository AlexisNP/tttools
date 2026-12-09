import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"
import type { World } from "@@/models/World"

const paramsSchema = z.object({
  id: z.coerce.number().positive().int()
})

/**
 * Removes a world's banner: the world stops pointing to it, then its files are deleted. Only
 * the world's GM can update it (RLS), so for anyone else nothing changes and the answer is 500.
 */
export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)

  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )

  if (paramsError) {
    throw createError({
      cause: "Utilisateur",
      fatal: false,
      message: "L'identifiant du monde est manquant ou mal renseigné.",
      status: 401
    })
  }

  try {
    const { data, error } = await client
      .from("worlds")
      .update({ banner_path: null } as never)
      .eq("id", params.id)
      .select(WORLD_FIELDS)
      .single<World>()

    if (error) throw error

    await removeWorldBanners(client, params.id)

    return data
  } catch {
    throw unknownError()
  }
})
