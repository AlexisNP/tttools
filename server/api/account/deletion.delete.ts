import { serverSupabaseClient, serverSupabaseUser } from "#supabase/server"

export default defineEventHandler(async (event) => {
  const user = await serverSupabaseUser(event)
  if (!user) throw accountForbiddenError()

  const client = await serverSupabaseClient(event)
  const { error } = await client.from("account_deletions").delete().eq("user_id", user.sub)

  if (error) throw unknownError()
  return { deletion: null }
})
