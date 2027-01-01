import { serverSupabaseClient } from "#supabase/server"
import { z } from "zod"
import type { Category } from "@@/models/Category"
import { CONTENT_TARGETS, type ReportedRelationship } from "@@/models/Moderation"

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
    pronouns,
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
    relationships:character_relationships!character_id (
      name,
      character:characters!target_character_id (name),
      category:character_categories (name),
      event:calendar_events (title)
    ),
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

interface StoredItem extends Record<string, unknown> {
  category?: Category | null
  categoryLinks?: StoredCategoryLink[]
  relationships?: {
    name: string
    character: { name: string } | null
    category: { name: string } | null
    event: { title: string } | null
  }[]
}

function toReportedItem({ relationships, categoryLinks, ...item }: StoredItem) {
  if (categoryLinks) return toSentEvent({ ...item, categoryLinks })
  if (!relationships) return item
  return {
    ...item,
    relationships: relationships.map(
      ({ name, character, category, event }): ReportedRelationship => ({
        name,
        target: character?.name ?? category?.name ?? event?.title ?? null
      })
    )
  }
}

export default defineEventHandler(async (event) => {
  await requireModerator(event)
  const params = validParams(event, paramsSchema, "Le contenu demandé est mal renseigné.")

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
      .eq("relationships.hidden", false)
      .order("id", { referencedTable: "relationships" })
  }

  const [item, reports, history] = await Promise.all([
    itemQuery.maybeSingle<StoredItem>(),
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
    item: item.data && toReportedItem(item.data),
    reports: reports.data,
    history: history.data
  }
})
