import type { SupabaseClient } from "@supabase/supabase-js"

const BANNED_MESSAGE = "Votre compte est banni : vous ne pouvez rien publier ni modifier."

export async function assertCanPost(client: SupabaseClient) {
  const { data, error } = await client.rpc("can_post")
  if (error) throw unknownError()
  if (!data) {
    throw forbiddenError(BANNED_MESSAGE, [
      { path: [], code: "account_banned", message: BANNED_MESSAGE }
    ])
  }
}
