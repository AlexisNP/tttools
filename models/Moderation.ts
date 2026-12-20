import { z } from "zod"

export const REPORT_TARGETS = ["world", "calendar", "event"] as const
export type ReportTarget = (typeof REPORT_TARGETS)[number]

export const REPORT_REASONS = [
  "spam",
  "hateful",
  "sexual",
  "violent",
  "illegal",
  "copyright",
  "personal_data",
  "other"
] as const
export type ReportReason = (typeof REPORT_REASONS)[number]

export const MODERATION_ACTIONS = ["approve", "reject", "hide", "restore", "dismiss"] as const
export type ModerationAction = (typeof MODERATION_ACTIONS)[number]

export const REVIEW_STATUSES = ["pending", "approved", "rejected"] as const
export type ReviewStatus = (typeof REVIEW_STATUSES)[number]

export const MODERATOR_ROLES = ["moderator", "admin", "sa"] as const

export const REPORT_STATUSES = ["open", "resolved", "dismissed"] as const
export type ReportStatus = (typeof REPORT_STATUSES)[number]

export const REPORT_DETAILS_MAX = 1000
export const MODERATION_NOTE_MAX = 500
export const MODERATION_NOTE_HTML_MAX = 4000

export interface Moderation {
  reviewStatus?: ReviewStatus
  reviewedAt?: string | null
  hiddenAt?: string | null
  note?: string | null
  reviewRequestedAt?: string | null
}

export interface ContentReport {
  id: number
  target: ReportTarget
  targetId: number
  reason: ReportReason
  details: string | null
  status: ReportStatus
  createdAt: string
}

export type OwnReport = Pick<ContentReport, "reason" | "createdAt">

export interface ModerationSummary {
  openReports: number
  openReportItems: number
  waitingForReview: number
  reviewRequests: number
  hidden: number
}

export interface ModerationHistoryLine {
  id: number
  action: ModerationAction | "request_review"
  target: ReportTarget
  targetId: number
  note: string | null
  createdAt: string
}

export const reportSchema = z.object({
  target: z.enum(REPORT_TARGETS),
  targetId: z.number().int().positive(),
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().optional()
})
export type Report = z.infer<typeof reportSchema>

export const reviewRequestSchema = z.object({
  target: z.enum(REPORT_TARGETS),
  targetId: z.number().int().positive()
})
export type ReviewRequest = z.infer<typeof reviewRequestSchema>

export interface ReportIssue {
  code: "details_required" | "too_long"
  field: "details"
}

export function reportIssues(report: Pick<Report, "reason" | "details">): ReportIssue[] {
  const details = report.details?.trim() ?? ""
  if (report.reason === "other" && !details) return [{ code: "details_required", field: "details" }]
  if (details.length > REPORT_DETAILS_MAX) return [{ code: "too_long", field: "details" }]
  return []
}

export const moderationSchema = z.object({
  target: z.enum(REPORT_TARGETS),
  targetId: z.number().int().positive(),
  action: z.enum(MODERATION_ACTIONS),
  note: z.string().optional()
})
export type ModerationRequest = z.infer<typeof moderationSchema>

export interface ModerationIssue {
  code: "note_required" | "too_long" | "action_not_allowed"
  field: "note" | "action"
}

const HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " "
}

export function richTextLength(html: string | null | undefined): number {
  if (!html) return 0
  const text = html
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, name: string) => {
      if (name[0] !== "#") return HTML_ENTITIES[name.toLowerCase()] ?? entity
      const code =
        name[1]?.toLowerCase() === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1))
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity
    })
  return text.trim().length
}

export function moderationIssues(
  request: Pick<ModerationRequest, "target" | "action" | "note">
): ModerationIssue[] {
  const issues: ModerationIssue[] = []

  if (
    (request.action === "approve" || request.action === "reject") &&
    request.target !== "calendar"
  )
    issues.push({ code: "action_not_allowed", field: "action" })

  const length = richTextLength(request.note)
  if ((request.action === "hide" || request.action === "reject") && length === 0)
    issues.push({ code: "note_required", field: "note" })
  else if (length > MODERATION_NOTE_MAX || (request.note?.length ?? 0) > MODERATION_NOTE_HTML_MAX)
    issues.push({ code: "too_long", field: "note" })

  return issues
}

export function canModerate(role: string | null | undefined): boolean {
  return (MODERATOR_ROLES as readonly string[]).includes(role ?? "")
}
