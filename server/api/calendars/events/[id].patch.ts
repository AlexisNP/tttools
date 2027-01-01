import { postEventBodySchema, type EventRepeat } from "@@/models/CalendarEvent"

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant de l'évènement est manquant ou mal renseigné."
  )
  const bodyData = await validBody(event, postEventBodySchema)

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

  return saveEvent(client, bodyData, params.id)
})
