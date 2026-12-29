import type { PostgrestError } from "@supabase/supabase-js"
import { ANNOUNCEMENT_TEXT_MAX, type AnnouncementIssue } from "@@/models/Announcement"
import {
  BAN_DAYS_MAX,
  type ModerationIssue,
  type ReportIssue,
  type ReportTarget
} from "@@/models/Moderation"
import { issuesByCode, type RequestIssue } from "@@/server/utils/request/apiErrors"

const INVALID_REPORT = "Le signalement n'est pas valide."
const INVALID_REVIEW_REQUEST = "La demande de vérification n'est pas valide."
const INVALID_DECISION = "La décision n'est pas valide."
const INVALID_ANNOUNCEMENT = "L'annonce n'est pas valide."

const REPORT_ISSUE_MESSAGES: Record<ReportIssue["code"], string> = {
  details_required: "Précisez ce qui ne va pas.",
  too_long: "Les précisions doivent faire 1000 caractères au plus."
}

const CONTENT_REPORT_ISSUES: Record<string, RequestIssue> = {
  ...issuesByCode("targetId", {
    report_target_not_found: "Ce contenu n'existe pas ou n'est plus visible.",
    report_own_content: "Vous ne pouvez pas signaler votre propre contenu.",
    already_reported: "Vous avez déjà signalé ce contenu."
  }),
  report_limit: {
    path: [],
    code: "report_limit",
    message: "Vous avez envoyé 10 signalements en 24 heures. Réessayez plus tard."
  }
}

const ACCOUNT_REPORT_ISSUES = {
  ...CONTENT_REPORT_ISSUES,
  ...issuesByCode("accountId", {
    report_target_not_found: "Ce compte n'existe pas ou n'est plus public.",
    report_own_content: "Vous ne pouvez pas vous signaler vous-même.",
    already_reported: "Vous avez déjà signalé ce compte."
  })
}

const REVIEW_REQUEST_ISSUES = issuesByCode("targetId", {
  target_not_found: "Ce contenu n'existe pas ou ne vous appartient pas.",
  review_already_requested: "Une nouvelle vérification est déjà demandée.",
  review_not_needed: "Ce contenu n'est ni masqué ni refusé."
})

const MODERATION_ISSUE_MESSAGES: Record<ModerationIssue["code"], string> = {
  reason_required: "Choisissez au moins un motif.",
  note_required: "Écrivez une note pour le propriétaire.",
  too_long: "La note doit faire 500 caractères au plus.",
  action_not_allowed: "Seuls les calendriers peuvent être approuvés ou refusés."
}

const CONTENT_DECISION_ISSUES = {
  ...issuesByCode("targetId", {
    target_not_found: "Ce contenu n'existe pas ou n'est pas visible par les modérateurs."
  }),
  ...issuesByCode("note", { note_required: MODERATION_ISSUE_MESSAGES.note_required }),
  ...issuesByCode("action", { action_not_allowed: MODERATION_ISSUE_MESSAGES.action_not_allowed })
}

const ACCOUNT_DECISION_ISSUES = {
  ...issuesByCode("accountId", {
    account_not_found: "Ce compte n'existe pas.",
    no_public_name: "Ce compte n'a pas de nom public.",
    no_open_report: "Aucun signalement n'est ouvert sur ce compte.",
    own_account: "Un autre modérateur doit décider pour votre compte.",
    staff_account: "Un modérateur ne peut pas être banni. Retirez-lui d'abord son rôle.",
    not_banned: "Ce compte n'est pas banni."
  }),
  ...issuesByCode("days", {
    duration_not_allowed: `Un bannissement temporaire dure de 1 à ${BAN_DAYS_MAX} jours.`
  }),
  ...issuesByCode("reasons", { reason_required: MODERATION_ISSUE_MESSAGES.reason_required }),
  ...issuesByCode("note", { note_required: MODERATION_ISSUE_MESSAGES.note_required })
}

const ANNOUNCEMENT_ISSUE_MESSAGES: Record<AnnouncementIssue["code"], string> = {
  text_required: "Écrivez l'annonce dans cette langue.",
  too_long: `L'annonce doit faire ${ANNOUNCEMENT_TEXT_MAX} caractères au plus.`
}

const ADMINS_ONLY_MESSAGE =
  "Seul un administrateur peut bannir définitivement ou modifier un bannissement définitif."

export function reportIssuesError(issues: ReportIssue[]) {
  return fieldIssuesError(issues, REPORT_ISSUE_MESSAGES, INVALID_REPORT)
}

export function reportDatabaseError(error: PostgrestError, target: ReportTarget) {
  const issues = target === "account" ? ACCOUNT_REPORT_ISSUES : CONTENT_REPORT_ISSUES
  const code = error.code === "23505" ? "already_reported" : error.message
  return knownIssueError(issues[code], INVALID_REPORT)
}

export function reviewRequestDatabaseError(error: PostgrestError) {
  return knownIssueError(REVIEW_REQUEST_ISSUES[error.message], INVALID_REVIEW_REQUEST)
}

export function moderationIssuesError(issues: ModerationIssue[]) {
  return fieldIssuesError(issues, MODERATION_ISSUE_MESSAGES, INVALID_DECISION)
}

export function announcementIssuesError(issues: AnnouncementIssue[]) {
  return fieldIssuesError(issues, ANNOUNCEMENT_ISSUE_MESSAGES, INVALID_ANNOUNCEMENT)
}

export function moderateDatabaseError(error: PostgrestError) {
  if (error.message === "moderation_only") return forbiddenError()
  return knownIssueError(CONTENT_DECISION_ISSUES[error.message], INVALID_DECISION)
}

export function accountDatabaseError(error: PostgrestError) {
  if (error.message === "moderation_only") return forbiddenError()
  if (error.message === "admins_only") {
    return forbiddenError(ADMINS_ONLY_MESSAGE, [
      { path: [], code: "admins_only", message: ADMINS_ONLY_MESSAGE }
    ])
  }
  return knownIssueError(ACCOUNT_DECISION_ISSUES[error.message], INVALID_DECISION)
}
