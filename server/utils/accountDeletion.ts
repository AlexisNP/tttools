import type { SupabaseClient } from "@supabase/supabase-js"
import type { AccountDeletion } from "@@/models/Account"

export const ACCOUNT_DELETION_FIELDS = "requestedAt:requested_at, dueAt:due_at"

export async function accountDeletion(client: SupabaseClient, userId: string) {
  const { data, error } = await client
    .from("account_deletions")
    .select(ACCOUNT_DELETION_FIELDS)
    .eq("user_id", userId)
    .maybeSingle<AccountDeletion>()

  if (error) throw unknownError()
  return { deletion: data }
}

export function accountForbiddenError() {
  return forbiddenError("Connectez-vous pour gérer votre compte.")
}
