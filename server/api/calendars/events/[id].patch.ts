import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"
import { postEventBodySchema, type CalendarEvent, type EventRepeat } from "@@/models/CalendarEvent"

const paramsSchema = z.object({
  id: z.coerce.number().positive().int()
})

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )
  const { data: bodyData, error: bodyError } = await readValidatedBody(event, (body) =>
    postEventBodySchema.safeParse(body)
  )

  if (paramsError) {
    throw validationError(
      schemaIssues(paramsError),
      "L'identifiant de l'évènement est manquant ou mal renseigné."
    )
  }

  if (bodyError) throw invalidBodyError(bodyError)

  // No `repeat` in the body keeps the event's rule (null removes it): check the dates against it
  let repeat = bodyData.event.repeat
  if (repeat === undefined) {
    const { data: current } = await client
      .from("calendar_events")
      .select("repeat")
      .eq("id", params.id)
      .maybeSingle<{ repeat: EventRepeat | null }>()
    repeat = current?.repeat
  }

  await assertValidEventDates(client, bodyData.calendarId, { ...bodyData.event, repeat })

  try {
    const { data, error } = await client
      .from("calendar_events")
      .update({
        start_date: bodyData?.event.startDate,
        end_date: bodyData.event.endDate,
        title: bodyData?.event.title,
        description: bodyData.event.description,
        location: bodyData.event.location,
        hidden: bodyData.event.hidden,
        ...(bodyData.event.category !== undefined && {
          category: bodyData.event.category?.id ?? null
        }),
        ...(bodyData.event.repeat !== undefined && { repeat: bodyData.event.repeat }),
        // Its dates were just checked against the calendar: they exist, none in a deleted month
        orphaned: false,
        removed_months: null,
        calendar_id: bodyData?.calendarId
      } as never)
      .eq("id", params.id)
      .select(EVENT_FIELDS)
      .single<CalendarEvent>()

    if (error) throw error

    return data
  } catch {
    throw unknownError()
  }
})
