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
    .select(
      `${MODERATION_ACTION_FIELDS},
      actor:users!moderation_actions_actor_id_fkey (username),
      world:worlds (id, name),
      calendar:calendars (id, shortId:short_id, name),
      event:calendar_events (id, title)`,
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to)
  if (error) throw unknownError()

  return { items: data, total: count ?? 0, page: query.page, pageSize: ADMIN_PAGE_SIZE }
})
