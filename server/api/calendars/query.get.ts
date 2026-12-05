import { serverSupabaseClient } from "#supabase/server"
import { z } from "zod"
import type { Calendar } from "@@/models/CalendarConfig"

const querySchema = z.object({
  id: z.coerce.number().positive().int().optional(),
  shortId: z.string().optional(),
  worldId: z.coerce.number().positive().int().optional(),
  full: z.coerce.boolean().optional()
})

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)
  const query = await getValidatedQuery(event, querySchema.parse)

  const partialFields = `
    id,
    shortId:short_id,
    name,
    today,
    months:calendar_months (${MONTH_FIELDS}),
    weekdays,
    weekStart:week_start,
    leapRules:leap_rules,
    seasons,
    eras,
    state,
    color,
    createdAt:created_at,
    updatedAt:updated_at,
    eventNb:calendar_events(count),
    world:worlds (
      id,
      name,
      gmId:gm_id
    )
  `

  const fullFields = `
    id,
    shortId:short_id,
    name,
    today,
    months:calendar_months (${MONTH_FIELDS}),
    weekdays,
    weekStart:week_start,
    leapRules:leap_rules,
    seasons,
    eras,
    state,
    color,
    createdAt:created_at,
    updatedAt:updated_at,
    events:calendar_events (${EVENT_FIELDS}),
    categories:calendar_event_categories (${CATEGORY_FIELDS}),
    moons:calendar_moons (${MOON_FIELDS}),
    eventNb:calendar_events(count),
    world:worlds (
      id,
      name,
      gmId:gm_id
    )
  `

  let output

  if (query.full) {
    // Moons in the order they were sent (see MOON_FIELDS)
    output = client.from("calendars").select(fullFields).order("id", { referencedTable: "moons" })
  } else {
    output = client.from("calendars").select(partialFields)
  }

  if (query.shortId) {
    return output.eq("short_id", query.shortId).limit(1).single<Calendar>()
  }

  if (query.id) {
    return output.eq("id", query.id).limit(1).single<Calendar>()
  }

  if (query.worldId) {
    output = output.eq("world_id", query.worldId)
  }

  return output.overrideTypes<Calendar[]>()
})
