import { postEventBodySchema } from "@@/models/CalendarEvent"

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)
  const bodyData = await validBody(event, postEventBodySchema)

  await assertValidEventDates(client, bodyData.calendarId, bodyData.event)

  return saveEvent(client, bodyData)
})
