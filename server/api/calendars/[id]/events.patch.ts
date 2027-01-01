import { patchEventsSchema } from "@@/models/CalendarEvent"

const EVENTS_ERRORS = {
  ...issuesByCode(["changes", "category"], {
    unknown_category: "Cette catégorie n'est pas dans ce calendrier."
  }),
  ...UNKNOWN_EVENT
}

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du calendrier est manquant ou mal renseigné."
  )
  const { ids, changes } = await validBody(event, patchEventsSchema)
  const { shift, ...fields } = changes
  const dates = shift && (await movedDates(client, params.id, ids, shift))

  const { error } = await client.rpc("update_calendar_events", {
    target_calendar: params.id,
    event_ids: ids,
    changes: { ...fields, ...(dates && { dates }) }
  } as never)

  if (error) {
    throw knownIssueError(
      EVENTS_ERRORS[error.message],
      "Les évènements n'ont pas pu être modifiés."
    )
  }

  return { updated: new Set(ids).size }
})
