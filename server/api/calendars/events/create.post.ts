import { serverSupabaseClient } from "#supabase/server"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { postEventBodySchema } from "@@/models/CalendarEvent"

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)
  const { data: bodyData, error: schemaError } = await readValidatedBody(event, (body) =>
    postEventBodySchema.safeParse(body)
  )

  if (schemaError) throw invalidBodyError(schemaError)

  await assertValidEventDates(client, bodyData.calendarId, bodyData.event)

  try {
    const { data, error } = await client
      .from("calendar_events")
      .insert({
        start_date: bodyData?.event.startDate,
        end_date: bodyData.event.endDate,
        title: bodyData?.event.title,
        description: bodyData.event.description,
        location: bodyData.event.location,
        hidden: bodyData.event.hidden,
        category: bodyData.event.category?.id,
        repeat: bodyData.event.repeat ?? null,
        calendar_id: bodyData?.calendarId
      } as never)
      .select(EVENT_FIELDS)
      .single<CalendarEvent>()

    if (error) throw error

    return data
  } catch (error) {
    throw writeError(error)
  }
})
