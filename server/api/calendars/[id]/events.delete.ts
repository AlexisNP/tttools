import { serverSupabaseClient } from "#supabase/server"
import { deleteEventsSchema } from "@@/models/CalendarEvent"

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)
  const client = await serverSupabaseClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du calendrier est manquant ou mal renseigné."
  )
  const { ids } = await validBody(event, deleteEventsSchema)

  const { error } = await client.rpc("delete_calendar_events", {
    target_calendar: params.id,
    event_ids: ids
  } as never)

  if (error) {
    throw knownIssueError(
      UNKNOWN_EVENT[error.message],
      "Les évènements n'ont pas pu être supprimés."
    )
  }

  return { deleted: new Set(ids).size }
})
