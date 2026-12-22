import { serverSupabaseClient } from "#supabase/server"
import { z } from "zod"
import { REPORT_REASONS, REPORT_STATUSES, REPORT_TARGETS } from "@@/models/Moderation"

const querySchema = pageQuerySchema.extend({
  status: z.enum([...REPORT_STATUSES, "all"]).default("open"),
  target: commaList(REPORT_TARGETS),
  reason: commaList(REPORT_REASONS)
})

export default defineEventHandler(async (event) => {
  await requireModerator(event)
  const { data: query, error: queryError } = await getValidatedQuery(event, querySchema.safeParse)
  if (queryError)
    throw validationError(schemaIssues(queryError), "Les filtres sont mal renseignés.")

  const client = await serverSupabaseClient(event)
  const rows = await fetchAll<ReportRow>((from, to) => {
    let reports = client
      .from("content_reports")
      .select(REPORT_ROW_FIELDS)
      .order("created_at")
      .order("id")
      .range(from, to)
    if (query.status !== "all") reports = reports.eq("status", query.status)
    if (query.target.length) reports = reports.in("target", query.target)
    if (query.reason.length) reports = reports.in("reason", query.reason)
    return reports.overrideTypes<ReportRow[], { merge: false }>()
  })

  return { ...paginate(groupReports(rows), query.page), reportCount: rows.length }
})
