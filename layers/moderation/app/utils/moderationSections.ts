import { canAnnounce } from "@@/models/Announcement"
import type { ModerationSummary } from "@@/models/Moderation"

export const MODERATION_SECTIONS = [
  "overview",
  "reports",
  "validation",
  "hidden",
  "accounts",
  "history",
  "announcement"
] as const
export type ModerationSection = (typeof MODERATION_SECTIONS)[number]

export const MODERATION_SECTION_PATHS: Record<ModerationSection, string> = {
  overview: "/admin",
  reports: "/admin/reports",
  validation: "/admin/validation",
  hidden: "/admin/hidden",
  accounts: "/admin/accounts",
  history: "/admin/history",
  announcement: "/admin/announcement"
}

export function visibleModerationSections(role: string | null | undefined): ModerationSection[] {
  return MODERATION_SECTIONS.filter((section) => section !== "announcement" || canAnnounce(role))
}

export function moderationSection(path: string): ModerationSection | null {
  const clean = path.replace(/\/+$/, "") || "/"
  if (clean === "/admin") return "overview"
  if (clean.startsWith("/admin/calendars/")) return "validation"
  return (
    MODERATION_SECTIONS.find(
      (section) =>
        section !== "overview" &&
        (clean === MODERATION_SECTION_PATHS[section] ||
          clean.startsWith(`${MODERATION_SECTION_PATHS[section]}/`))
    ) ?? null
  )
}

export function moderationSectionCount(
  section: ModerationSection,
  summary: ModerationSummary | null | undefined
): number | undefined {
  if (!summary) return undefined
  if (section === "reports") return summary.openReports
  if (section === "validation") return summary.waitingForReview + summary.reviewRequests
  if (section === "hidden") return summary.hidden
  return undefined
}
