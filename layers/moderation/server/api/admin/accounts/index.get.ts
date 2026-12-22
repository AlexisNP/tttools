import { serverSupabaseClient } from "#supabase/server"
import { z } from "zod"
import {
  ACCOUNT_SEARCH_MIN,
  type AccountBan,
  type AdminPage,
  type ModeratedAccount,
  type Person
} from "@@/models/Moderation"

const querySchema = pageQuerySchema.extend({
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
  const [from, to] = pageRange(query.page)
  const found = query.q
    ? await searchAccounts(client, query.q)
        .order("username")
        .order("id")
        .range(from, to)
        .overrideTypes<ModeratedAccount[], { merge: false }>()
    : await client
        .from("account_bans")
        .select(`${BAN_FIELDS}, user:users (${PERSON_FIELDS})`, { count: "exact" })
        .is("is_active", true)
        .order("created_at", { ascending: false })
        .order("user_id")
        .range(from, to)
        .overrideTypes<(AccountBan & { user: Person & { id: string } })[], { merge: false }>()
  if (found.error) throw unknownError()

  const items = found.data.map((row) => {
    if ("user" in row) {
      const { user, ...ban } = row
      return { ...user, ban }
    }
    const { id, username, profile, ban } = row
    return { id, username, profile, ban }
  })
  return { items, total: found.count ?? 0, page: query.page, pageSize: ADMIN_PAGE_SIZE }
})
