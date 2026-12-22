import { serverSupabaseClient } from "#supabase/server"

export default defineEventHandler(async (event) => {
  await requireModerator(event)
  const { data: query, error: queryError } = await getValidatedQuery(
    event,
    pageQuerySchema.safeParse
  )
  if (queryError) throw validationError(schemaIssues(queryError), "La page est mal renseignée.")

  const client = await serverSupabaseClient(event)
  return fetchPage(query.page, (from, to) =>
    client
      .from("moderation_actions")
      .select(HISTORY_FIELDS, { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to)
  )
})
