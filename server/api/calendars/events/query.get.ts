import { serverSupabaseClient } from "#supabase/server"
import { z } from "zod"
import type { CalendarEvent } from "@@/models/CalendarEvent"

const querySchema = z.object({
  calendarId: z.coerce.number().positive().int()
})

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)
  const query = await getValidatedQuery(event, querySchema.parse)

  const output = client.from("calendar_events").select(EVENT_FIELDS)

  if (query.calendarId) {
    output.eq("calendar_id", query.calendarId)
  }

  return output.returns<CalendarEvent[]>()
})
