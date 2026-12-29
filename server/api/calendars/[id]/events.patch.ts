import { serverSupabaseClient } from "#supabase/server"
import { patchEventsSchema } from "@@/models/CalendarEvent"

const EVENTS_ERRORS: Record<string, RequestIssue> = {
  unknown_category: {
    path: ["changes", "category"],
    code: "unknown_category",
    message: "Cette catégorie n'est pas dans ce calendrier."
  },
  unknown_event: {
    path: ["ids"],
    code: "unknown_event",
    message: "Un de ces évènements n'est plus dans ce calendrier."
  }
}

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du calendrier est manquant ou mal renseigné."
  )
  const { data: bodyData, error: bodyError } = await readValidatedBody(event, (body) =>
    patchEventsSchema.safeParse(body)
  )

  if (bodyError) throw invalidBodyError(bodyError)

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
