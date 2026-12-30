import { characterIssues, postCharacterSchema } from "@@/models/Characters"

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)
  const bodyData = await validBody(event, postCharacterSchema)

  const { worldId, ...details } = bodyData
  const issues = characterIssues(details)
  if (issues.length) throw characterIssuesError(issues)

  const { data, error } = await client.rpc("save_character", {
    details,
    target_world: worldId
  } as never)

  if (error) throw characterSaveError(error, details.calendarId)

  return { id: data as number }
})
