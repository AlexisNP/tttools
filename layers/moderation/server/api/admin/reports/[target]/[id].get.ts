import { serverSupabaseClient } from "#supabase/server"
import { z } from "zod"
import { CONTENT_TARGETS } from "@@/models/Moderation"

const paramsSchema = z.object({
  target: z.enum(CONTENT_TARGETS),
  id: z.coerce.number().int().positive()
})

const OWNER = `owner:users!worlds_gm_id_fkey (${PERSON_FIELDS})`

const ITEM_FIELDS = {
  world: `${WORLD_FIELDS}, ${OWNER}`,
  calendar: `
    id,
    shortId:short_id,
    name,
    state,
    color,
    createdAt:created_at,
    updatedAt:updated_at,
    moderation,
    editedSinceReview:edited_since_review,
    world:worlds (id, name, state, gmId:gm_id, ${OWNER})
  `,
  event: `
    ${EVENT_FIELDS},
    createdAt:created_at,
    updatedAt:updated_at,
    calendar:calendars (
      id,
      shortId:short_id,
      name,
      months:calendar_months (name, position),
      world:worlds (id, name, gmId:gm_id, ${OWNER})
    )
  `,
  character: `
    id,
    shortId:short_id,
    name,
    description,
    wiki,
    hidden,
    portraitPath:portrait_path,
    birth,
    death,
    createdAt:created_at,
    updatedAt:updated_at,
    moderation,
    sections:character_sections (id, title, content),
    calendar:calendars (
      id,
      shortId:short_id,
      name,
      months:calendar_months (name, position)
    ),
    world:worlds (id, name, gmId:gm_id, ${OWNER})
  `
}
const ITEM_TABLES = {
  world: "worlds",
  calendar: "calendars",
  event: "calendar_events",
  character: "characters"
} as const

export default defineEventHandler(async (event) => {
  await requireModerator(event)
  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )
  if (paramsError) {
    throw validationError(schemaIssues(paramsError), "Le contenu demandé est mal renseigné.")
  }

  const client = await serverSupabaseClient(event)
  const itemQuery = client
    .from(ITEM_TABLES[params.target])
    .select(ITEM_FIELDS[params.target])
    .eq("id", params.id)
  if (params.target === "character") {
    itemQuery
      .eq("sections.hidden", false)
      .order("position", { referencedTable: "sections" })
      .order("id", { referencedTable: "sections" })
  }

  const [item, reports, history] = await Promise.all([
    itemQuery.maybeSingle<Record<string, unknown>>(),
    client
      .from("content_reports")
      .select(ITEM_REPORT_FIELDS)
      .eq("target", params.target)
      .eq("target_id", params.id)
      .order("created_at", { ascending: false }),
    client
      .from("moderation_actions")
      .select(
        `${MODERATION_ACTION_FIELDS}, actor:users!moderation_actions_actor_id_fkey (${PERSON_FIELDS})`
      )
      .eq("target", params.target)
      .eq("target_id", params.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
  ])

  if (item.error || reports.error || history.error) throw unknownError()

  return {
    target: params.target,
    targetId: params.id,
    item: item.data,
    reports: reports.data,
    history: history.data
  }
})
