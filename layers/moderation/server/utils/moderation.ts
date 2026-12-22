import type { H3Event } from "h3"
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js"
import { z } from "zod"
import { serverSupabaseUser } from "#supabase/server"
import {
  BAN_DAYS_MAX,
  canModerate,
  personName,
  type AccountBan,
  type ModeratedAccount,
  type ModerationIssue,
  type Person,
  type ReasonCount,
  type ReportedItem,
  type ReportIssue,
  type ReportReason,
  type ReportStatus,
  type ReportTarget
} from "@@/models/Moderation"

export const ADMIN_PAGE_SIZE = 20
const ROWS_PER_REQUEST = 1000

export async function requireModerator(event: H3Event) {
  const user = await serverSupabaseUser(event)
  if (!user || !canModerate(user.user_role as string | undefined)) throw forbiddenError()
  return user
}

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1)
})

export function pageRange(page: number): [number, number] {
  const from = (page - 1) * ADMIN_PAGE_SIZE
  return [from, from + ADMIN_PAGE_SIZE - 1]
}

export function paginate<T>(items: T[], page: number) {
  const [from, to] = pageRange(page)
  return { items: items.slice(from, to + 1), total: items.length, page, pageSize: ADMIN_PAGE_SIZE }
}

export function commaList<T extends string>(values: readonly [T, ...T[]]) {
  return z
    .string()
    .optional()
    .transform((value) => (value ? value.split(",").filter(Boolean) : []))
    .pipe(z.array(z.enum(values)))
}

export async function fetchAll<T>(
  query: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>
): Promise<T[]> {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await query(rows.length, rows.length + ROWS_PER_REQUEST - 1)
    if (error) throw unknownError()
    if (!data?.length) return rows
    rows.push(...data)
    if (data.length < ROWS_PER_REQUEST) return rows
  }
}

const REVIEW_QUEUES = {
  waiting: "review_status.eq.pending",
  edited: "and(review_status.eq.approved,edited_since_review.is.true)"
}

export function reviewQueueQuery(
  client: SupabaseClient,
  queues: (keyof typeof REVIEW_QUEUES)[],
  fields: string,
  options?: { count?: "exact"; head?: boolean }
) {
  return client
    .from("calendars")
    .select(fields, options)
    .eq("state", "published")
    .is("moderation_hidden_at", null)
    .eq("world.state", "published")
    .is("world.moderation_hidden_at", null)
    .not("owner_banned", "is", true)
    .or(queues.map((queue) => REVIEW_QUEUES[queue]).join(","))
}

export function countReasons(reasons: ReportReason[]): ReasonCount[] {
  const counts = new Map<ReportReason, number>()
  for (const reason of reasons) counts.set(reason, (counts.get(reason) ?? 0) + 1)
  return [...counts].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count)
}

export const PERSON_FIELDS = "id, username, profile:profiles (name)"

export const BAN_FIELDS = "reasons, note, expiresAt:expires_at, createdAt:created_at"

export type AccountRow = Person & { id: string; ban: AccountBan | null }

export function toModeratedAccount({ id, username, profile, ban }: AccountRow): ModeratedAccount {
  const isOver = !!ban?.expiresAt && new Date(ban.expiresAt).getTime() <= Date.now()
  return { id, username, name: profile?.name ?? null, ban: isOver ? null : ban }
}

export function searchAccounts(client: SupabaseClient, text: string) {
  const pattern = `%${text.replace(/[\\%_]/g, "\\$&")}%`
  const quoted = `"${pattern.replace(/[\\"]/g, "\\$&")}"`
  return client
    .from("users")
    .select(`${PERSON_FIELDS}, ban:account_bans (${BAN_FIELDS}), named:profiles (user_id)`, {
      count: "exact"
    })
    .ilike("named.name", pattern)
    .or(`username.ilike.${quoted},named.not.is.null`)
}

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
  banReasons:ban_reasons,
  banExpiresAt:ban_expires_at,
  createdAt:created_at
`

export const ITEM_REPORT_FIELDS = `
  ${REPORT_FIELDS},
  snapshot,
  resolvedAt:resolved_at,
  reporter:users!content_reports_reporter_id_fkey (${PERSON_FIELDS})
`

export const HISTORY_FIELDS = `
  ${MODERATION_ACTION_FIELDS},
  actor:users!moderation_actions_actor_id_fkey (${PERSON_FIELDS}),
  owner:users!moderation_actions_owner_id_fkey (${PERSON_FIELDS}),
  world:worlds (id, name),
  calendar:calendars (id, shortId:short_id, name),
  event:calendar_events (id, title)
`

export interface ReportedTarget {
  target: ReportTarget
  targetId: number | null
  ownerId: string | null
}

export interface ReportRow extends ReportedTarget {
  reason: ReportReason
  status: ReportStatus
  createdAt: string
  snapshot: { name?: string | null; title?: string }
  world: { id: number; name: string } | null
  calendar: { id: number; shortId: string; name: string } | null
  event: { id: number; title: string } | null
  owner: (Person & { id: string }) | null
}

export const REPORT_ROW_FIELDS = `
  target,
  targetId:target_id,
  ownerId:owner_id,
  reason,
  status,
  createdAt:created_at,
  snapshot,
  world:worlds (id, name),
  calendar:calendars (id, shortId:short_id, name),
  event:calendar_events (id, title),
  owner:users!content_reports_owner_id_fkey (${PERSON_FIELDS})
`

export function reportedKey({ target, targetId, ownerId }: ReportedTarget): string {
  return `${target}:${targetId ?? ownerId}`
}

function currentTitle(report: ReportRow): string | undefined {
  if (report.target === "world") return report.world?.name
  if (report.target === "calendar") return report.calendar?.name
  if (report.target === "event") return report.event?.title
  return personName(report.owner) ?? undefined
}

export function groupReports(oldestFirst: ReportRow[]): ReportedItem[] {
  const groups = new Map<string, ReportRow[]>()
  for (const row of oldestFirst) {
    const key = reportedKey(row)
    groups.set(key, [...(groups.get(key) ?? []), row])
  }

  return [...groups.values()]
    .map((reports) => {
      const first = reports[0]!
      const latest = reports[reports.length - 1]!
      const current = currentTitle(first)
      const open = reports.filter((r) => r.status === "open")
      return {
        target: first.target,
        targetId: first.targetId,
        title: current ?? first.snapshot.title ?? first.snapshot.name ?? "",
        deleted: current === undefined,
        calendar: first.target === "event" ? first.calendar : null,
        world: first.target === "world" ? null : first.world,
        account:
          first.target === "account" && first.owner
            ? { id: first.owner.id, username: first.owner.username }
            : null,
        reportCount: reports.length,
        reasons: countReasons(reports.map((r) => r.reason)),
        status: open.length ? ("open" as const) : latest.status,
        waitingSince: (open[0] ?? first).createdAt,
        lastReportedAt: latest.createdAt
      }
    })
    .sort(
      (a, b) =>
        Number(b.status === "open") - Number(a.status === "open") ||
        a.waitingSince.localeCompare(b.waitingSince)
    )
}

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

const ACCOUNT_REPORT_MESSAGES: Record<string, string> = {
  report_target_not_found: "Ce compte n'existe pas ou n'est plus public.",
  report_own_content: "Vous ne pouvez pas vous signaler vous-même.",
  already_reported: "Vous avez déjà signalé ce compte."
}

export function reportDatabaseError(error: PostgrestError, target: ReportTarget) {
  const issue =
    error.code === "23505"
      ? {
          path: ["targetId"],
          code: "already_reported",
          message: "Vous avez déjà signalé ce contenu."
        }
      : REPORT_DATABASE_ISSUES[error.message]
  if (!issue) return unknownError()
  const accountMessage = target === "account" && ACCOUNT_REPORT_MESSAGES[issue.code]
  return validationError(
    [accountMessage ? { ...issue, path: ["accountId"], message: accountMessage } : issue],
    "Le signalement n'est pas valide."
  )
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

const MODERATION_ISSUE_MESSAGES: Record<ModerationIssue["code"], string> = {
  reason_required: "Choisissez au moins un motif.",
  note_required: "Écrivez une note pour le propriétaire.",
  too_long: "La note doit faire 500 caractères au plus.",
  action_not_allowed: "Seuls les calendriers peuvent être approuvés ou refusés."
}

export function moderationIssuesError(issues: ModerationIssue[]) {
  return validationError(
    issues.map((issue) => ({
      path: [issue.field],
      code: issue.code,
      message: MODERATION_ISSUE_MESSAGES[issue.code]
    })),
    "La décision n'est pas valide."
  )
}

export function moderateDatabaseError(error: PostgrestError) {
  if (error.message === "moderation_only") return forbiddenError()
  if (error.message === "target_not_found") {
    return validationError(
      [
        {
          path: ["targetId"],
          code: "target_not_found",
          message: "Ce contenu n'existe pas ou n'est pas visible par les modérateurs."
        }
      ],
      "La décision n'est pas valide."
    )
  }
  if (error.message === "note_required" || error.message === "action_not_allowed") {
    return moderationIssuesError([
      { code: error.message, field: error.message === "note_required" ? "note" : "action" }
    ])
  }
  return unknownError()
}

const ACCOUNT_DATABASE_ISSUES: Record<string, string> = {
  account_not_found: "Ce compte n'existe pas.",
  no_public_name: "Ce compte n'a pas de nom public.",
  no_open_report: "Aucun signalement n'est ouvert sur ce compte.",
  own_account: "Un autre modérateur doit décider pour votre compte.",
  staff_account: "Un modérateur ne peut pas être banni : retirez-lui d'abord son rôle.",
  not_banned: "Ce compte n'est pas banni.",
  duration_not_allowed: `Un bannissement temporaire dure de 1 à ${BAN_DAYS_MAX} jours.`
}

const ADMINS_ONLY_MESSAGE =
  "Seul un administrateur peut bannir définitivement ou modifier un bannissement définitif."

export function accountDatabaseError(error: PostgrestError) {
  if (error.message === "moderation_only") return forbiddenError()
  if (error.message === "admins_only") {
    return forbiddenError(ADMINS_ONLY_MESSAGE, [
      { path: [], code: "admins_only", message: ADMINS_ONLY_MESSAGE }
    ])
  }
  if (error.message === "reason_required" || error.message === "note_required") {
    return moderationIssuesError([
      { code: error.message, field: error.message === "note_required" ? "note" : "reasons" }
    ])
  }
  const message = ACCOUNT_DATABASE_ISSUES[error.message]
  if (!message) return unknownError()
  return validationError(
    [
      {
        path: [error.message === "duration_not_allowed" ? "days" : "accountId"],
        code: error.message,
        message
      }
    ],
    "La décision n'est pas valide."
  )
}
