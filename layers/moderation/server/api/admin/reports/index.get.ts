import { serverSupabaseClient } from "#supabase/server"
import { z } from "zod"
import {
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGETS,
  type ReportReason,
  type ReportStatus,
  type ReportTarget
} from "@@/models/Moderation"

const querySchema = pageQuerySchema.extend({
  status: z.enum([...REPORT_STATUSES, "all"]).default("open"),
  target: commaList(REPORT_TARGETS),
  reason: commaList(REPORT_REASONS)
})

interface ReportRow {
  target: ReportTarget
  targetId: number
  reason: ReportReason
  status: ReportStatus
  createdAt: string
  snapshot: { name?: string; title?: string }
  world: { id: number; name: string } | null
  calendar: { id: number; shortId: string; name: string } | null
  event: { id: number; title: string } | null
}

export default defineEventHandler(async (event) => {
  await requireModerator(event)
  const { data: query, error: queryError } = await getValidatedQuery(event, querySchema.safeParse)
  if (queryError)
    throw validationError(schemaIssues(queryError), "Les filtres sont mal renseignés.")

  const client = await serverSupabaseClient(event)
  const rows = await fetchAll<ReportRow>((from, to) => {
    let reports = client
      .from("content_reports")
      .select(
        `target, targetId:target_id, reason, status, createdAt:created_at, snapshot,
        world:worlds (id, name),
        calendar:calendars (id, shortId:short_id, name),
        event:calendar_events (id, title)`
      )
      .order("created_at")
      .order("id")
      .range(from, to)
    if (query.status !== "all") reports = reports.eq("status", query.status)
    if (query.target.length) reports = reports.in("target", query.target)
    if (query.reason.length) reports = reports.in("reason", query.reason)
    return reports.overrideTypes<ReportRow[], { merge: false }>()
  })

  const groups = new Map<string, ReportRow[]>()
  for (const row of rows) {
    const key = `${row.target}:${row.targetId}`
    groups.set(key, [...(groups.get(key) ?? []), row])
  }

  const items = [...groups.values()].map((reports) => {
    const first = reports[0]!
    const current =
      first.target === "world"
        ? first.world?.name
        : first.target === "calendar"
          ? first.calendar?.name
          : first.event?.title
    const open = reports.filter((r) => r.status === "open")
    const latest = reports[reports.length - 1]!
    return {
      target: first.target,
      targetId: first.targetId,
      title: current ?? first.snapshot.title ?? first.snapshot.name ?? "",
      deleted: current === undefined,
      calendar: first.target === "event" ? first.calendar : null,
      world: first.target === "world" ? null : first.world,
      reportCount: reports.length,
      reasons: countReasons(reports.map((r) => r.reason)),
      status: open.length ? ("open" as const) : latest.status,
      waitingSince: (open[0] ?? first).createdAt,
      lastReportedAt: latest.createdAt
    }
  })

  items.sort(
    (a, b) =>
      Number(b.status === "open") - Number(a.status === "open") ||
      a.waitingSince.localeCompare(b.waitingSince)
  )

  return { ...paginate(items, query.page), reportCount: rows.length }
})
