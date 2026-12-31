import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"

const querySchema = z
  .object({
    id: z.coerce.number().positive().int().optional(),
    shortId: z.string().min(1).optional(),
    worldId: z.coerce.number().positive().int().optional()
  })
  .refine(({ id, shortId, worldId }) => id || shortId || worldId)

export default defineEventHandler(async (event) => {
  const { id, shortId, worldId } = await getValidatedQuery(event, querySchema.parse)

  if (shortId) return { data: await readMap(visitorSupabaseClient(event), "short_id", shortId) }

  const client = await serverSupabaseClient(event)
  return { data: id ? await readMap(client, "id", id) : await readWorldMaps(client, worldId!) }
})
