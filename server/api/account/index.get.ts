import { serverSupabaseClient, serverSupabaseUser } from "#supabase/server"
import type { AccountOverview } from "@@/models/Account"

export default defineEventHandler(async (event) => {
  const user = await serverSupabaseUser(event)
  if (!user) throw accountForbiddenError()

  const client = await serverSupabaseClient(event)
  const { data, error } = await client.rpc("account_overview")

  if (error) throw unknownError()
  return data as AccountOverview
})
