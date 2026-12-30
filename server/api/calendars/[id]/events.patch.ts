import { patchEventsSchema } from "@@/models/CalendarEvent"

const EVENTS_ERRORS = {
  ...issuesByCode(["changes", "category"], {
    unknown_category: "Cette catégorie n'est pas dans ce calendrier."
  }),
  ...issuesByCode("ids", {
    unknown_event: "Un de ces évènements n'est plus dans ce calendrier."
  })
}

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du calendrier est manquant ou mal renseigné."
  )
  const bodyData = await validBody(event, patchEventsSchema)

  const { error } = await client.rpc("update_calendar_events", {
    target_calendar: params.id,
    event_ids: bodyData.ids,
    changes: bodyData.changes
  } as never)

  if (error) {
    throw knownIssueError(
      EVENTS_ERRORS[error.message],
      "Les évènements n'ont pas pu être modifiés."
    )
  }

  return { updated: new Set(bodyData.ids).size }
})
