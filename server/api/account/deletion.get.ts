import { serverSupabaseClient, serverSupabaseUser } from "#supabase/server"

export default defineEventHandler(async (event) => {
  const user = await serverSupabaseUser(event)
  if (!user) throw accountForbiddenError()

  return accountDeletion(await serverSupabaseClient(event), user.sub)
})
