import { serverSupabaseClient } from "#supabase/server"

export default defineEventHandler(async (event) => {
  await requireModerator(event)
  const { data: query, error: queryError } = await getValidatedQuery(
    event,
    pageQuerySchema.safeParse
  )
  if (queryError) throw validationError(schemaIssues(queryError), "La page est mal renseignée.")

  const client = await serverSupabaseClient(event)
  const [from, to] = pageRange(query.page)
  const { data, count, error } = await client
    .from("moderation_actions")
    .select(HISTORY_FIELDS, { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to)
  if (error) throw unknownError()

  return { items: data, total: count ?? 0, page: query.page, pageSize: ADMIN_PAGE_SIZE }
})
