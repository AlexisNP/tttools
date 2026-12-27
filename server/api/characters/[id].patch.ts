import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"
import { characterIssues, characterSchema } from "@@/models/Characters"

const paramsSchema = z.object({
  id: z.coerce.number().positive().int()
})

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )
  const { data: bodyData, error: bodyError } = await readValidatedBody(event, (body) =>
    characterSchema.safeParse(body)
  )

  if (paramsError) {
    throw validationError(
      schemaIssues(paramsError),
      "L'identifiant du personnage est manquant ou mal renseigné."
    )
  }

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
