import { serverSupabaseClient, serverSupabaseUser } from "#supabase/server"
import type { AccountExport } from "@@/models/Account"

export default defineEventHandler(async (event) => {
  const user = await serverSupabaseUser(event)
  if (!user) throw accountForbiddenError()

  const client = await serverSupabaseClient(event)
  const { data, error } = await client.rpc("export_account")

  if (error || !data) throw unknownError()
  setHeader(event, "Cache-Control", "no-store")
  return data as AccountExport
})
