import { serverSupabaseClient } from "#supabase/server"
import { characterIssues, characterSchema } from "@@/models/Characters"

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du personnage est manquant ou mal renseigné."
  )
  const { data: bodyData, error: bodyError } = await readValidatedBody(event, (body) =>
    characterSchema.safeParse(body)
  )

  if (bodyError) throw invalidBodyError(bodyError)

  const issues = characterIssues(bodyData)
  if (issues.length) throw characterIssuesError(issues)

  const { data, error } = await client.rpc("save_character", {
    details: bodyData,
    target_character: params.id
  } as never)

  if (error) throw characterSaveError(error, bodyData.calendarId)

  return { id: data as number }
})
