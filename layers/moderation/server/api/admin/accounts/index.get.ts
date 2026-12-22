import { serverSupabaseClient } from "#supabase/server"
import { z } from "zod"
import {
  ACCOUNT_SEARCH_MIN,
  ACCOUNT_STATUSES,
  type AdminPage,
  type ModeratedAccount
} from "@@/models/Moderation"

const querySchema = pageQuerySchema.extend({
  status: z.enum(ACCOUNT_STATUSES).default("all"),
  q: z
    .string()
    .trim()
    .transform((q) => q || undefined)
    .pipe(z.string().min(ACCOUNT_SEARCH_MIN).optional())
    .optional()
})

export default defineEventHandler(async (event): Promise<AdminPage<ModeratedAccount>> => {
  await requireModerator(event)
  const { data: query, error: queryError } = await getValidatedQuery(event, querySchema.safeParse)
  if (queryError)
    throw validationError(schemaIssues(queryError), "La recherche est mal renseignée.")

  const client = await serverSupabaseClient(event)
  const { items, ...page } = await fetchPage(query.page, (from, to) =>
    accountsQuery(client, query)
      .range(from, to)
      .overrideTypes<ModeratedAccount[], { merge: false }>()
  )
  return {
    ...page,
    items: items.map(({ id, username, profile, ban }) => ({ id, username, profile, ban }))
  }
})
