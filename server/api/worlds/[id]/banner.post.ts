import { randomUUID } from "node:crypto"
import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"
import {
  WORLD_BANNER_BUCKET,
  WORLD_BANNER_TYPES,
  isWorldBannerType,
  worldBannerIssues,
  type World
} from "@@/models/World"

const paramsSchema = z.object({
  id: z.coerce.number().positive().int()
})

/**
 * Sets a world's banner from the image sent as the `banner` field of a multipart body (the form
 * has shrunk it already). The file is stored first, under a new name, then the world points to
 * it, then the world's other banner files are deleted. The storage policies let only the
 * world's GM store the file.
 */
export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )

  if (paramsError) {
    throw validationError(
      schemaIssues(paramsError),
      "L'identifiant du monde est manquant ou mal renseigné."
    )
  }

  const parts = await readMultipartFormData(event)
  const file = parts?.find((part) => part.name === "banner")
  const type = file?.type ?? ""
  const issues = worldBannerIssues(file ? { type, size: file.data.length } : null)
  if (issues.length || !file || !isWorldBannerType(type)) throw bannerIssuesError(issues)

  const bucket = client.storage.from(WORLD_BANNER_BUCKET)
  const path = `${params.id}/${randomUUID()}.${WORLD_BANNER_TYPES[type]}`

  try {
    const { error: uploadError } = await bucket.upload(path, file.data, {
      contentType: type,
      upsert: false
    })
    if (uploadError) throw uploadError

    const { data, error } = await client
      .from("worlds")
      .update({ banner_path: path } as never)
      .eq("id", params.id)
      .select(WORLD_FIELDS)
      .single<World>()

    if (error) {
      // The world was not changed: the new file would be left pointing nowhere
      await bucket.remove([path])
      throw error
    }

    await removeWorldBanners(client, params.id, path)

    return data
  } catch {
    throw unknownError()
  }
})
