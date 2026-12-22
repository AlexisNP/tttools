import { serverSupabaseClient } from "#supabase/server"
import type { ModerationSummary } from "@@/models/Moderation"

const MODERATED_TABLES = ["worlds", "calendars", "calendar_events"] as const

export default defineEventHandler(async (event): Promise<ModerationSummary> => {
  await requireModerator(event)
  const client = await serverSupabaseClient(event)

  const count = async (query: PromiseLike<{ count: number | null; error: unknown }>) => {
    const { count, error } = await query
    if (error) throw unknownError()
    return count ?? 0
  }
  const countEach = async (column: string) =>
    (
      await Promise.all(
        MODERATED_TABLES.map((table) =>
          count(
            client.from(table).select("id", { count: "exact", head: true }).not(column, "is", null)
          )
        )
      )
    ).reduce((sum, n) => sum + n, 0)

  const [openReports, waitingForReview, reviewRequests, hidden] = await Promise.all([
    fetchAll<{ target: string; targetId: number }>((from, to) =>
      client
        .from("content_reports")
        .select("target, targetId:target_id")
        .eq("status", "open")
        .order("id")
        .range(from, to)
    ),
    count(
      reviewQueueQuery(client, ["waiting", "edited"], "id, world:worlds!inner(id)", {
        count: "exact",
        head: true
      })
    ),
    countEach("review_requested_at"),
    countEach("moderation_hidden_at")
  ])

  return {
    openReports: openReports.length,
    openReportItems: new Set(openReports.map((r) => `${r.target}:${r.targetId}`)).size,
    waitingForReview,
    reviewRequests,
    hidden
  }
})
