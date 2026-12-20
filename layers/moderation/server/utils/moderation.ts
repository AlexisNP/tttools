import type { PostgrestError } from "@supabase/supabase-js"
import type { ReportIssue } from "@@/models/Moderation"

export const REPORT_FIELDS = `
  id,
  target,
  targetId:target_id,
  reason,
  details,
  status,
  createdAt:created_at
`

export const MODERATION_ACTION_FIELDS = `
  id,
  action,
  target,
  targetId:target_id,
  note,
  createdAt:created_at
`

const REPORT_ISSUE_MESSAGES: Record<ReportIssue["code"], string> = {
  details_required: "Précisez ce qui ne va pas.",
  too_long: "Les précisions doivent faire 1000 caractères au plus."
}

export function reportIssuesError(issues: ReportIssue[]) {
  return validationError(
    issues.map((issue) => ({
      path: [issue.field],
      code: issue.code,
      message: REPORT_ISSUE_MESSAGES[issue.code]
    })),
    "Le signalement n'est pas valide."
  )
}

const REPORT_DATABASE_ISSUES: Record<string, { path: string[]; code: string; message: string }> = {
  report_target_not_found: {
    path: ["targetId"],
    code: "report_target_not_found",
    message: "Ce contenu n'existe pas ou n'est plus visible."
  },
  report_own_content: {
    path: ["targetId"],
    code: "report_own_content",
    message: "Vous ne pouvez pas signaler votre propre contenu."
  },
  report_limit: {
    path: [],
    code: "report_limit",
    message: "Vous avez envoyé 10 signalements en 24 heures : réessayez plus tard."
  }
}

export function reportDatabaseError(error: PostgrestError) {
  const issue =
    error.code === "23505"
      ? {
          path: ["targetId"],
          code: "already_reported",
          message: "Vous avez déjà signalé ce contenu."
        }
      : REPORT_DATABASE_ISSUES[error.message]
  if (!issue) return unknownError()
  return validationError([issue], "Le signalement n'est pas valide.")
}

const REVIEW_REQUEST_ISSUES: Record<string, { path: string[]; code: string; message: string }> = {
  target_not_found: {
    path: ["targetId"],
    code: "target_not_found",
    message: "Ce contenu n'existe pas ou ne vous appartient pas."
  },
  review_already_requested: {
    path: ["targetId"],
    code: "review_already_requested",
    message: "Une nouvelle vérification est déjà demandée."
  },
  review_not_needed: {
    path: ["targetId"],
    code: "review_not_needed",
    message: "Ce contenu n'est ni masqué ni refusé."
  }
}

export function reviewRequestDatabaseError(error: PostgrestError) {
  const issue = REVIEW_REQUEST_ISSUES[error.message]
  if (!issue) return unknownError()
  return validationError([issue], "La demande de vérification n'est pas valide.")
}
