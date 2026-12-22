import { z } from "zod"
import type { Category } from "./Category"
import type { CalendarEvent } from "./CalendarEvent"
import type { CalendarMonth } from "./CalendarMonth"
import type { RPGDate } from "./Date"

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

export interface ModerationDecision extends ModerationHistoryLine {
  actor: { id: string; username: string | null } | null
}

export interface ReasonCount {
  reason: ReportReason
  count: number
}

export interface AdminPage<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface ReportedItem {
  target: ReportTarget
  targetId: number
  title: string
  deleted: boolean
  calendar: { id: number; shortId: string; name: string } | null
  world: { id: number; name: string } | null
  reportCount: number
  reasons: ReasonCount[]
  status: ReportStatus
  waitingSince: string
  lastReportedAt: string
}

export interface ReportedItemsPage extends AdminPage<ReportedItem> {
  reportCount: number
}

export interface ModerationHistoryEntry extends ModerationHistoryLine {
  actor: { username: string | null } | null
  world: { id: number; name: string } | null
  calendar: { id: number; shortId: string; name: string } | null
  event: { id: number; title: string } | null
}

export interface ReportSnapshot {
  name?: string
  title?: string
  description?: string | null
  location?: string | null
  wiki?: string | null
  world?: string | null
}

export interface ReportOnItem extends ContentReport {
  snapshot: ReportSnapshot
  resolvedAt: string | null
  reporter: { username: string | null } | null
}

export interface ItemOwner {
  username: string | null
}

export interface ReportDetailWorld {
  id: number
  name: string
  description?: string | null
  gmId: string
  owner: ItemOwner | null
  moderation?: Moderation | null
  updatedAt?: string
}

export interface ReportDetailCalendar {
  id: number
  shortId: string
  name: string
  updatedAt?: string
  moderation?: Moderation | null
  months?: { name: string; position: number }[]
  world: Omit<ReportDetailWorld, "moderation"> | null
}

export interface ReportDetailEvent {
  id: number
  title: string
  description?: string | null
  location?: string | null
  wiki?: string | null
  startDate: RPGDate
  endDate?: RPGDate | null
  category?: Category | null
  secondaryCategories?: Category[]
  moderation?: Moderation | null
  updatedAt?: string
  calendar: ReportDetailCalendar | null
}

export interface ItemContext {
  id: number
  name: string
}

export interface ReviewRequestItem {
  target: ReportTarget
  targetId: number
  title: string
  calendar: (ItemContext & { shortId: string; world: ItemContext | null }) | null
  world: ItemContext | null
  moderation: Moderation
  decidedBy: string | null
  editedSinceDecision: boolean
}

export interface WaitingCalendar {
  id: number
  shortId: string
  name: string
  createdAt: string
  updatedAt: string | null
  reviewStatus: "pending" | "approved"
  reviewedAt: string | null
  editedSinceReview: boolean
  eventNb: number
  world: ItemContext & { owner: ItemOwner | null }
  openReports: { world: number; calendar: number; events: number }
}

export interface ValidationQueue {
  requests: ReviewRequestItem[]
  waiting: AdminPage<WaitingCalendar>
  edited: AdminPage<WaitingCalendar>
}

export interface HiddenItem {
  target: ReportTarget
  targetId: number
  title: string
  shortId: string | null
  owner: string | null
  calendarNb: number | null
  calendar: (ItemContext & { shortId: string; world: ItemContext | null }) | null
  world: ItemContext | null
  moderation: Moderation
  hiddenBy: string | null
}

export interface CalendarUnderReview {
  id: number
  shortId: string
  name: string
  today: RPGDate
  months: CalendarMonth[]
  weekdays: string[] | null
  seasons: unknown[] | null
  eras: unknown[] | null
  moonNb: { count: number }[]
  createdAt: string
  updatedAt: string
  moderation: Moderation | null
  editedSinceReview: boolean
  world: {
    id: number
    name: string
    description: string | null
    bannerPath: string | null
    moderation: Moderation | null
    owner: ItemOwner | null
  } | null
}

export interface CalendarReview {
  calendar: CalendarUnderReview | null
  events: CalendarEvent[]
  lastDecision: ModerationDecision | null
  openReports: { world: ReasonCount[]; calendar: ReasonCount[]; events: number } | null
}

export type ReportDetailItem = ReportDetailWorld | ReportDetailCalendar | ReportDetailEvent

export interface ReportDetail {
  target: ReportTarget
  targetId: number
  item: ReportDetailItem | null
  reports: ReportOnItem[]
  history: ModerationDecision[]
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
