import { serverSupabaseClient } from "#supabase/server"
import { patchCharactersSchema } from "@@/models/Characters"

const CHARACTERS_ERRORS: Record<string, RequestIssue> = {
  unknown_category: {
    path: ["changes", "categoryId"],
    code: "unknown_category",
    message: "Cette catégorie n'est pas dans ce monde."
  },
  unknown_character: {
    path: ["ids"],
    code: "unknown_character",
    message: "Un de ces personnages n'est plus dans ce monde."
  }
}

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du monde est manquant ou mal renseigné."
  )
  const { data: bodyData, error: bodyError } = await readValidatedBody(event, (body) =>
    patchCharactersSchema.safeParse(body)
  )

  if (bodyError) throw invalidBodyError(bodyError)

  const { error } = await client.rpc("update_characters", {
    target_world: params.id,
    character_ids: bodyData.ids,
    changes: bodyData.changes
  } as never)

  if (error) {
    throw knownIssueError(
      CHARACTERS_ERRORS[error.message],
      "Les personnages n'ont pas pu être modifiés."
    )
  }

  return { updated: new Set(bodyData.ids).size }
})
