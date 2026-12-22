import type { H3Event } from "h3"
import { createClient } from "@supabase/supabase-js"
import { PROFILE_NAME_MAX, PROFILE_NAME_MIN, type ProfileIssue } from "@@/models/Profile"

export function visitorSupabaseClient(event: H3Event) {
  const { url, key } = useRuntimeConfig(event).public.supabase
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

const PROFILE_ISSUE_MESSAGES: Record<ProfileIssue["code"], string> = {
  name_length: `Le nom public doit faire de ${PROFILE_NAME_MIN} à ${PROFILE_NAME_MAX} caractères.`,
  name_at: "Le nom public ne peut pas contenir de « @ ».",
  name_removed: "Un modérateur a retiré ce nom public."
}

export function profileIssuesError(issues: ProfileIssue[]) {
  return validationError(
    issues.map((issue) => ({
      path: [issue.field],
      code: issue.code,
      message: PROFILE_ISSUE_MESSAGES[issue.code]
    })),
    "Le profil n'est pas valide."
  )
}
