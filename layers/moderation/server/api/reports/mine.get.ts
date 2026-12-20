import { serverSupabaseClient, serverSupabaseUser } from "#supabase/server"
import { z } from "zod"
import { REPORT_TARGETS } from "@@/models/Moderation"

const querySchema = z.object({
  target: z.enum(REPORT_TARGETS),
  targetId: z.coerce.number().int().positive()
})

export default defineEventHandler(async (event) => {
  const { data: query, error: queryError } = await getValidatedQuery(event, querySchema.safeParse)
  if (queryError) {
    throw validationError(schemaIssues(queryError), "Le contenu demandé est mal renseigné.")
  }

  const user = await serverSupabaseUser(event)
  if (!user) return { reported: false }

  const client = await serverSupabaseClient(event)
  const { data, error } = await client
    .from("content_reports")
    .select("id")
    .eq("target", query.target)
    .eq("target_id", query.targetId)
    .eq("reporter_id", user.sub)
    .eq("status", "open")
    .limit(1)

  if (error) throw unknownError()
  return { reported: data.length > 0 }
})
