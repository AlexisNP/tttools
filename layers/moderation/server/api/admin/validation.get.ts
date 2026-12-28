import { serverSupabaseClient } from "#supabase/server"
import type {
  AdminPage,
  Moderation,
  ModerationAction,
  ContentTarget,
  Person
} from "@@/models/Moderation"

interface Context {
  id: number
  name: string
}

interface RequestRow {
  id: number
  name?: string
  title?: string
  updatedAt: string | null
  moderation: Moderation
  world?: Context | null
  calendar?: (Context & { shortId: string; world: Context | null }) | null
}

interface WaitingRow {
  id: number
  shortId: string
  name: string
  createdAt: string
  updatedAt: string | null
  reviewStatus: "pending" | "approved"
  reviewedAt: string | null
  editedSinceReview: boolean
  eventNb: { count: number }[]
  world: Context & { owner: Person | null }
}

interface ActionRow {
  target: ContentTarget
  targetId: number
  action: ModerationAction
  createdAt: string
  actor: { username: string } | null
}

const querySchema = pageQuerySchema.extend({ editedPage: pageQuerySchema.shape.page })

const WAITING_FIELDS = `
  id, shortId:short_id, name, createdAt:created_at, updatedAt:updated_at,
  reviewStatus:review_status, reviewedAt:reviewed_at, editedSinceReview:edited_since_review,
  eventNb:calendar_events (count),
  world:worlds!inner (id, name, owner:users!worlds_gm_id_fkey (${PERSON_FIELDS}))
`

const REQUEST_QUERIES = {
  world: { table: "worlds", fields: "id, name, updatedAt:updated_at, moderation" },
  calendar: {
    table: "calendars",
    fields: "id, shortId:short_id, name, updatedAt:updated_at, moderation, world:worlds (id, name)"
  },
  event: {
    table: "calendar_events",
    fields: `id, title, updatedAt:updated_at, moderation,
      calendar:calendars (id, shortId:short_id, name, world:worlds (id, name))`
  },
  character: {
    table: "characters",
    fields: "id, name, updatedAt:updated_at, moderation, world:worlds (id, name)"
  }
} as const

export default defineEventHandler(async (event) => {
  await requireModerator(event)
  const { data: query, error: queryError } = await getValidatedQuery(event, querySchema.safeParse)
  if (queryError) throw validationError(schemaIssues(queryError), "La page est mal renseignée.")

  const client = await serverSupabaseClient(event)

  const [requestRows, waiting, edited] = await Promise.all([
    Promise.all(
      (Object.keys(REQUEST_QUERIES) as ContentTarget[]).map(async (target) => {
        const { table, fields } = REQUEST_QUERIES[target]
        const rows = await fetchAll<RequestRow>((from, to) =>
          client
            .from(table)
            .select(fields)
            .not("review_requested_at", "is", null)
            .order("id")
            .range(from, to)
            .overrideTypes<RequestRow[], { merge: false }>()
        )
        return rows.map((row) => ({ target, row }))
      })
    ),
    fetchPage(query.page, (from, to) =>
      reviewQueueQuery(client, ["waiting"], WAITING_FIELDS, { count: "exact" })
        .order("created_at")
        .order("id")
        .range(from, to)
        .overrideTypes<WaitingRow[], { merge: false }>()
    ),
    fetchPage(query.editedPage, (from, to) =>
      reviewQueueQuery(client, ["edited"], WAITING_FIELDS, { count: "exact" })
        .order("reviewed_at")
        .order("id")
        .range(from, to)
        .overrideTypes<WaitingRow[], { merge: false }>()
    )
  ])

  const requests = requestRows.flat()
  const decisions = requests.length
    ? await client
        .from("moderation_actions")
        .select(
          "target, targetId:target_id, action, createdAt:created_at, actor:users!moderation_actions_actor_id_fkey (username)"
        )
        .in("action", ["hide", "reject"])
        .in(
          "target_id",
          requests.map(({ row }) => row.id)
        )
        .order("created_at", { ascending: false })
        .overrideTypes<ActionRow[], { merge: false }>()
    : { data: [] as ActionRow[], error: null }
  if (decisions.error) throw unknownError()

  const worldIds = [...new Set([...waiting.items, ...edited.items].map((c) => c.world.id))]
  const openReports = worldIds.length
    ? await client
        .from("content_reports")
        .select("target, targetId:target_id, calendarId:calendar_id")
        .eq("status", "open")
        .in("world_id", worldIds)
        .overrideTypes<
          { target: ContentTarget; targetId: number; calendarId: number | null }[],
          { merge: false }
        >()
    : { data: [], error: null }
  if (openReports.error) throw unknownError()

  const openReportNb = (target: ContentTarget, key: "targetId" | "calendarId", id: number) =>
    openReports.data.filter((r) => r.target === target && r[key] === id).length

  const withReports = (page: AdminPage<WaitingRow>) => ({
    ...page,
    items: page.items.map(({ eventNb, ...calendar }) => ({
      ...calendar,
      eventNb: eventNb[0]?.count ?? 0,
      openReports: {
        world: openReportNb("world", "targetId", calendar.world.id),
        calendar: openReportNb("calendar", "targetId", calendar.id),
        events: openReportNb("event", "calendarId", calendar.id)
      }
    }))
  })

  return {
    requests: requests
      .map(({ target, row }) => {
        const decision = decisions.data.find((d) => d.target === target && d.targetId === row.id)
        const decidedAt = row.moderation.hiddenAt ?? row.moderation.reviewedAt ?? null
        return {
          target,
          targetId: row.id,
          title: row.name ?? row.title ?? "",
          calendar: row.calendar ?? null,
          world: row.world ?? row.calendar?.world ?? null,
          moderation: row.moderation,
          decidedBy: decision?.actor?.username ?? null,
          editedSinceDecision: Boolean(decidedAt && row.updatedAt && row.updatedAt > decidedAt)
        }
      })
      .sort((a, b) =>
        (a.moderation.reviewRequestedAt ?? "").localeCompare(b.moderation.reviewRequestedAt ?? "")
      ),
    waiting: withReports(waiting),
    edited: withReports(edited)
  }
})
