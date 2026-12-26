import { serverSupabaseClient } from "#supabase/server"
import { z } from "zod"
import type { ReportReason, ReportTarget } from "@@/models/Moderation"

const paramsSchema = z.object({
  id: z.coerce.number().int().positive()
})

const LATEST_EVENTS = 5

interface ReportRow {
  target: ReportTarget
  calendarId: number | null
  reason: ReportReason
}

export default defineEventHandler(async (event) => {
  await requireModerator(event)
  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )
  if (paramsError) {
    throw validationError(
      schemaIssues(paramsError),
      "L'identifiant du calendrier est manquant ou mal renseigné."
    )
  }

  const client = await serverSupabaseClient(event)
  const [calendar, events, lastDecision] = await Promise.all([
    client
      .from("calendars")
      .select(
        `id, shortId:short_id, name, state, listOnExplore:list_on_explore, color, today,
        months:calendar_months (${MONTH_FIELDS}),
        weekdays, weekStart:week_start, leapRules:leap_rules, seasons, eras,
        moonNb:calendar_moons (count),
        createdAt:created_at, updatedAt:updated_at,
        moderation, editedSinceReview:edited_since_review,
        world:worlds (
          id, name, description, color, bannerPath:banner_path, state, updatedAt:updated_at,
          moderation, gmId:gm_id, owner:users!worlds_gm_id_fkey (${PERSON_FIELDS})
        )`
      )
      .eq("id", params.id)
      .maybeSingle<{ world: { id: number } | null } & Record<string, unknown>>(),
    client
      .from("calendar_events")
      .select(EVENT_FIELDS)
      .eq("calendar_id", params.id)
      .eq("hidden", false)
      .is("moderation_hidden_at", null)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(LATEST_EVENTS),
    client
      .from("moderation_actions")
      .select(
        `${MODERATION_ACTION_FIELDS}, actor:users!moderation_actions_actor_id_fkey (${PERSON_FIELDS})`
      )
      .eq("target", "calendar")
      .eq("target_id", params.id)
      .neq("action", "request_review")
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle()
  ])
  if (calendar.error || events.error || lastDecision.error) throw unknownError()
  if (!calendar.data) return { calendar: null, events: [], lastDecision: null, openReports: null }

  const worldId = calendar.data.world?.id
  const reports = worldId
    ? await client
        .from("content_reports")
        .select("target, calendarId:calendar_id, reason")
        .eq("status", "open")
        .eq("world_id", worldId)
        .overrideTypes<ReportRow[], { merge: false }>()
    : { data: [] as ReportRow[], error: null }
  if (reports.error) throw unknownError()

  const reasons = (keep: (r: ReportRow) => boolean) =>
    countReasons(reports.data.filter(keep).map((r) => r.reason))

  return {
    calendar: calendar.data,
    events: events.data,
    lastDecision: lastDecision.data,
    openReports: {
      world: reasons((r) => r.target === "world"),
      calendar: reasons((r) => r.target === "calendar" && r.calendarId === params.id),
      events: reports.data.filter((r) => r.target === "event" && r.calendarId === params.id).length
    }
  }
})
