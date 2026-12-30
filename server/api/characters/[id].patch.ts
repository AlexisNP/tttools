import { characterIssues, characterSchema } from "@@/models/Characters"

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du personnage est manquant ou mal renseigné."
  )
  const bodyData = await validBody(event, characterSchema)

  const issues = characterIssues(bodyData)
  if (issues.length) throw characterIssuesError(issues)

  const { data, error } = await client.rpc("save_character", {
    details: bodyData,
    target_character: params.id
  } as never)

  if (error) throw characterSaveError(error, bodyData.calendarId)

  return { id: data as number }
})
