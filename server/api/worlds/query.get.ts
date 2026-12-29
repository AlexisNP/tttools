import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"
import type { World } from "@@/models/World"

const querySchema = z.object({
  id: z.coerce.number().positive().int().optional(),
  full: z.coerce.boolean().optional(),
  gmId: z.string().optional()
})

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)
  const query = await getValidatedQuery(event, querySchema.parse)

  const fullFields = `
    ${WORLD_FIELDS},
    calendars (
      id,
      name,
      color,
      today,
      state,
      moderation,
      months:calendar_months (${MONTH_FIELDS}),
      weekdays,
      weekStart:week_start,
      leapRules:leap_rules,
      seasons,
      eras,
      createdAt:created_at,
      updatedAt:updated_at,
      eventNb:calendar_events(count)
    )
  `
  const partialFields = WORLD_FIELDS

  let output

  if (query.full) {
    output = client.from("worlds").select(fullFields)
  } else {
    output = client.from("worlds").select(partialFields)
  }

  if (query.id) {
    const { data, error } = await output.eq("id", query.id).maybeSingle<World>()
    if (error) throw unknownError()
    return { data }
  }

  const { data, error } = await (
    query.gmId ? output.eq("gm_id", query.gmId) : output
  ).overrideTypes<World[]>()
  if (error) throw unknownError()
  return { data }
})
