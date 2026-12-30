import type { H3Event } from "h3"
import type { SupabaseClient } from "@supabase/supabase-js"
import { serverSupabaseClient, serverSupabaseUser } from "#supabase/server"

const BANNED_MESSAGE = "Votre compte est banni. Vous ne pouvez rien publier ni modifier."

export async function assertSignedIn(event: H3Event) {
  const user = await serverSupabaseUser(event)
  if (!user) throw forbiddenError("Connectez-vous pour publier ou modifier du contenu.")
}

export async function assertCanPost(client: SupabaseClient) {
  const { data, error } = await client.rpc("can_post")
  if (error) throw unknownError()
  if (!data) {
    throw forbiddenError(BANNED_MESSAGE, [
      { path: [], code: "account_banned", message: BANNED_MESSAGE }
    ])
  }
}

export async function postingClient(event: H3Event) {
  await assertSignedIn(event)
  const client = await serverSupabaseClient(event)
  await assertCanPost(client)
  return client
}
