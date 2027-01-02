import { patchEventsSchema } from "@@/models/CalendarEvent"

const TOO_MANY = issuesByCode(["changes", "addCategoryIds"], {
  too_many_event_categories: TOO_MANY_EVENT_CATEGORIES
})
const EVENTS_ERRORS: Record<string, RequestIssue | undefined> = {
  ...TOO_MANY,
  too_many_rows: TOO_MANY.too_many_event_categories,
  ...issuesByCode("changes", {
    unknown_category: "Une de ces catégories n'est pas dans ce calendrier."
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
