import {
  personName,
  type Person,
  type ReasonCount,
  type ReportedItem,
  type ReportReason,
  type ReportStatus,
  type ReportTarget
} from "@@/models/Moderation"
import { PERSON_FIELDS } from "./moderationQueries"

export interface ReportedTarget {
  target: ReportTarget
  targetId: number | null
  ownerId: string | null
}

export interface ReportRow extends ReportedTarget {
  reason: ReportReason
  status: ReportStatus
  createdAt: string
  snapshotName: string | null
  snapshotTitle: string | null
  world: { id: number; name: string } | null
  calendar: { id: number; shortId: string; name: string } | null
  event: { id: number; title: string } | null
  character: { id: number; name: string } | null
  owner: (Person & { id: string }) | null
}

export const REPORT_ROW_FIELDS = `
  target,
  targetId:target_id,
  ownerId:owner_id,
  reason,
  status,
  createdAt:created_at,
  snapshotName:snapshot->>name,
  snapshotTitle:snapshot->>title,
  world:worlds (id, name),
  calendar:calendars (id, shortId:short_id, name),
  event:calendar_events (id, title),
  character:characters (id, name),
  owner:users!content_reports_owner_id_fkey (${PERSON_FIELDS})
`

export function reportedKey({ target, targetId, ownerId }: ReportedTarget): string {
  return `${target}:${targetId ?? ownerId}`
}

function currentTitle(report: ReportRow): string | undefined {
  if (report.target === "world") return report.world?.name
  if (report.target === "calendar") return report.calendar?.name
  if (report.target === "event") return report.event?.title
  if (report.target === "character") return report.character?.name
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
        title: current ?? first.snapshotTitle ?? first.snapshotName ?? "",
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

export function countReasons(reasons: ReportReason[]): ReasonCount[] {
  const counts = new Map<ReportReason, number>()
  for (const reason of reasons) counts.set(reason, (counts.get(reason) ?? 0) + 1)
  return [...counts].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count)
}
