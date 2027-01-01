import { serverSupabaseClient } from "#supabase/server"
import { z } from "zod"

const querySchema = z.object({
  calendarId: z.coerce.number().positive().int()
})

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)
  const query = await getValidatedQuery(event, querySchema.parse)

  const { data, error } = await client
    .from("calendar_events")
    .select(EVENT_FIELDS)
    .eq("calendar_id", query.calendarId)
    .overrideTypes<StoredEvent[], { merge: false }>()
  if (error) throw unknownError()
  return { data: data.map(toSentEvent) }
})
