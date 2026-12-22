import { serverSupabaseClient, serverSupabaseUser } from "#supabase/server"

const ALREADY_CLOSED = "23505"

export default defineEventHandler(async (event) => {
  const user = await serverSupabaseUser(event)
  if (!user) throw accountForbiddenError()

  const client = await serverSupabaseClient(event)
  const { error } = await client.from("account_deletions").insert({ user_id: user.sub } as never)

  if (error && error.code !== ALREADY_CLOSED) throw unknownError()
  return accountDeletion(client, user.sub)
})
