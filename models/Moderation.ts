import { z } from "zod"
import type { Category } from "./Category"
import type { CalendarEvent } from "./CalendarEvent"
import type { CalendarMonth } from "./CalendarMonth"
import type { CharacterSection } from "./Characters"
import type { RPGDate } from "./Date"

export const CONTENT_TARGETS = ["world", "calendar", "event", "character"] as const
export type ContentTarget = (typeof CONTENT_TARGETS)[number]

export const REPORT_TARGETS = [...CONTENT_TARGETS, "account"] as const
export type ReportTarget = (typeof REPORT_TARGETS)[number]

export const REASON_GROUPS = {
  respect: ["insults", "harassment", "threats", "impersonation"],
  hate: ["racism", "antisemitism", "homophobia", "transphobia", "misogyny", "extremism", "hateful"],
  content: ["sexual", "violent", "personal_data", "copyright", "illegal"],
  spam: ["spam"],
  other: ["other"]
} as const
export type ReasonGroup = keyof typeof REASON_GROUPS

export const REPORT_REASONS = [
  ...REASON_GROUPS.respect,
  ...REASON_GROUPS.hate,
  ...REASON_GROUPS.content,
  ...REASON_GROUPS.spam,
  ...REASON_GROUPS.other
] as const
export type ReportReason = (typeof REPORT_REASONS)[number]

export const MODERATION_ACTIONS = ["approve", "reject", "hide", "restore", "dismiss"] as const
export type ModerationAction = (typeof MODERATION_ACTIONS)[number]

export const ACCOUNT_DECISIONS = ["dismiss", "remove_name"] as const
export type AccountDecision = (typeof ACCOUNT_DECISIONS)[number]

export const ACCOUNT_ACTIONS = ["ban", "unban"] as const
export type AccountAction = (typeof ACCOUNT_ACTIONS)[number]

export const BAN_REASONS = [
  ...REASON_GROUPS.respect,
  ...REASON_GROUPS.hate,
  ...REASON_GROUPS.content,
  ...REASON_GROUPS.spam
] as const
export type BanReason = (typeof BAN_REASONS)[number]

export const BAN_DAYS = [1, 7, 30, 90] as const
export const BAN_DAYS_MAX = 90
export const ACCOUNT_SEARCH_MIN = 3
export const ACCOUNT_CHARACTERS = 50

export const ACCOUNT_STATUSES = ["all", "banned"] as const
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number]

export const REVIEW_STATUSES = ["pending", "approved", "rejected"] as const
export type ReviewStatus = (typeof REVIEW_STATUSES)[number]

export const MODERATOR_ROLES = ["moderator", "admin", "sa"] as const
export const DEFINITIVE_BAN_ROLES = ["admin", "sa"] as const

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

export interface Person {
  id?: string
  username: string | null
  profile?: { name: string | null } | null
}

export interface ContentReport {
  id: number
  target: ReportTarget
  targetId: number | null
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
  action: ModerationAction | AccountDecision | AccountAction | "request_review"
  target: ReportTarget
  targetId: number | null
  note: string | null
  banReasons: BanReason[] | null
  banExpiresAt: string | null
  removedName: string | null
  createdAt: string
}

export interface AccountBan {
  reasons: BanReason[]
  note: string | null
  expiresAt: string | null
  createdAt: string
}

export interface ModeratedAccount extends Person {
  id: string
  ban: AccountBan | null
}

export interface ModerationDecision extends ModerationHistoryLine {
  actor: (Person & { id: string }) | null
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
  targetId: number | null
  title: string
  deleted: boolean
  calendar: { id: number; shortId: string; name: string } | null
  world: { id: number; name: string } | null
  account: { id: string; username: string | null } | null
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
  actor: Person | null
  owner: Person | null
  world: { id: number; name: string } | null
  calendar: { id: number; shortId: string; name: string } | null
  event: { id: number; title: string } | null
  character: ItemContext | null
}

export interface ReportedRelationship {
  name: string
  target: string | null
}

export interface ReportSnapshot {
  name?: string
  title?: string
  pronouns?: string | null
  description?: string | null
  location?: string | null
  wiki?: string | null
  world?: string | null
  sections?: Pick<CharacterSection, "title" | "content">[]
  relationships?: ReportedRelationship[]
}

export interface ReportOnItem extends ContentReport {
  snapshot: ReportSnapshot
  resolvedAt: string | null
  reporter: Person | null
}

export interface ReportDetailWorld {
  id: number
  name: string
  description?: string | null
  gmId: string
  owner: Person | null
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

export interface ReportDetailCharacter {
  id: number
  shortId: string
  name: string
  pronouns?: string | null
  description?: string | null
  wiki?: string | null
  hidden: boolean
  portraitPath?: string | null
  birth?: RPGDate | null
  death?: RPGDate | null
  sections: Pick<CharacterSection, "id" | "title" | "content">[]
  relationships?: ReportedRelationship[]
  moderation?: Moderation | null
  updatedAt?: string | null
  calendar: Pick<ReportDetailCalendar, "id" | "shortId" | "name" | "months"> | null
  world: Omit<ReportDetailWorld, "moderation"> | null
}

export interface ItemContext {
  id: number
  name: string
}

export interface ReviewRequestItem {
  target: ContentTarget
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
  world: ItemContext & { owner: Person | null }
  openReports: { world: number; calendar: number; events: number }
}

export interface ValidationQueue {
  requests: ReviewRequestItem[]
  waiting: AdminPage<WaitingCalendar>
  edited: AdminPage<WaitingCalendar>
}

export interface HiddenItem {
  target: ContentTarget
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
  listOnExplore: boolean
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
    gmId: string | null
    owner: Person | null
  } | null
}

export interface CalendarReview {
  calendar: CalendarUnderReview | null
  events: CalendarEvent[]
  lastDecision: ModerationDecision | null
  openReports: { world: ReasonCount[]; calendar: ReasonCount[]; events: number } | null
}

export type ReportDetailItem =
  ReportDetailWorld | ReportDetailCalendar | ReportDetailEvent | ReportDetailCharacter

export interface ReportDetail {
  target: ContentTarget
  targetId: number
  item: ReportDetailItem | null
  reports: ReportOnItem[]
  history: ModerationDecision[]
}

export interface AccountWorld {
  id: number
  name: string
  state: string
  moderation: Moderation | null
  calendars: {
    id: number
    shortId: string
    name: string
    state: string
    moderation: Moderation | null
  }[]
  characters: {
    id: number
    shortId: string
    name: string
    hidden: boolean
    moderation: Moderation | null
  }[]
  characterNb: number
  maps: { id: number; shortId: string; name: string }[]
}

export interface AccountDetail {
  account: ModeratedAccount & { isStaff: boolean; hasProfile: boolean }
  worlds: AccountWorld[]
  reports: ReportOnItem[]
  reportedItems: ReportedItem[]
  history: ModerationHistoryEntry[]
}

const reportFields = {
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().optional()
}
export const reportSchema = z.discriminatedUnion("target", [
  z.object({
    target: z.enum(CONTENT_TARGETS),
    targetId: z.number().int().positive(),
    ...reportFields
  }),
  z.object({ target: z.literal("account"), accountId: z.uuid(), ...reportFields })
])
export type Report = z.infer<typeof reportSchema>

export const reviewRequestSchema = z.object({
  target: z.enum(CONTENT_TARGETS),
  targetId: z.number().int().positive()
})
export type ReviewRequest = z.infer<typeof reviewRequestSchema>

export const accountDecisionSchema = z.object({
  accountId: z.uuid(),
  action: z.enum(ACCOUNT_DECISIONS)
})
export type AccountDecisionRequest = z.infer<typeof accountDecisionSchema>

export const banSchema = z.object({
  accountId: z.uuid(),
  reasons: z.array(z.enum(BAN_REASONS)),
  days: z.number().int().min(1).max(BAN_DAYS_MAX).nullable(),
  note: z.string().optional()
})
export type BanRequest = z.infer<typeof banSchema>

export const unbanSchema = z.object({ accountId: z.uuid() })
export type UnbanRequest = z.infer<typeof unbanSchema>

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
  target: z.enum(CONTENT_TARGETS),
  targetId: z.number().int().positive(),
  action: z.enum(MODERATION_ACTIONS),
  note: z.string().optional()
})
export type ModerationRequest = z.infer<typeof moderationSchema>

export interface ModerationIssue {
  code: "reason_required" | "note_required" | "too_long" | "action_not_allowed"
  field: "reasons" | "note" | "action"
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

function noteIssues(note: string | undefined, required: boolean): ModerationIssue[] {
  const length = richTextLength(note)
  if (required && length === 0) return [{ code: "note_required", field: "note" }]
  if (length > MODERATION_NOTE_MAX || (note?.length ?? 0) > MODERATION_NOTE_HTML_MAX)
    return [{ code: "too_long", field: "note" }]
  return []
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

  const noteRequired = request.action === "hide" || request.action === "reject"
  return [...issues, ...noteIssues(request.note, noteRequired)]
}

export function banIssues({
  reasons,
  note
}: Pick<BanRequest, "reasons" | "note">): ModerationIssue[] {
  const isSpamOnly = reasons.length > 0 && reasons.every((reason) => reason === "spam")
  const issues = noteIssues(note, !isSpamOnly)
  return reasons.length ? issues : [{ code: "reason_required", field: "reasons" }, ...issues]
}

export function canModerate(role: string | null | undefined): boolean {
  return (MODERATOR_ROLES as readonly string[]).includes(role ?? "")
}

export function canBanForGood(role: string | null | undefined): boolean {
  return (DEFINITIVE_BAN_ROLES as readonly string[]).includes(role ?? "")
}

export function personName(person: Person | null | undefined): string | null {
  return person?.profile?.name || person?.username || null
}
