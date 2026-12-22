import { serverSupabaseClient, serverSupabaseUser } from "#supabase/server"
import { z } from "zod"
import { CONTENT_TARGETS, type OwnReport } from "@@/models/Moderation"

const querySchema = z.object({
  target: z.enum(CONTENT_TARGETS),
  targetId: z.coerce.number().int().positive()
})

export default defineEventHandler(async (event): Promise<{ report: OwnReport | null }> => {
  const { data: query, error: queryError } = await getValidatedQuery(event, querySchema.safeParse)
  if (queryError) {
    throw validationError(schemaIssues(queryError), "Le contenu demandé est mal renseigné.")
  }

  const user = await serverSupabaseUser(event)
  if (!user) return { report: null }

  const client = await serverSupabaseClient(event)
  const { data, error } = await client
    .from("content_reports")
    .select("reason, createdAt:created_at")
    .eq("target", query.target)
    .eq("target_id", query.targetId)
    .eq("reporter_id", user.sub)
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(1)
    .overrideTypes<OwnReport[], { merge: false }>()

  if (error) throw unknownError()
  return { report: data[0] ?? null }
})
