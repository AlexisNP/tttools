import { serverSupabaseClient } from "#supabase/server"
import { characterIssues, postCharacterSchema } from "@@/models/Characters"

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const { data: bodyData, error: bodyError } = await readValidatedBody(event, (body) =>
    postCharacterSchema.safeParse(body)
  )

  if (bodyError) throw invalidBodyError(bodyError)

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
