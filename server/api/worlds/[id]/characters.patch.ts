import { CHARACTER_CATEGORIES_MAX, patchCharactersSchema } from "@@/models/Characters"

const CHARACTERS_ERRORS = {
  ...issuesByCode("changes", {
    unknown_category: "Une de ces catégories n'est pas dans ce monde."
  }),
  ...issuesByCode(["changes", "addCategoryIds"], {
    too_many_rows: `Un personnage a au plus ${CHARACTER_CATEGORIES_MAX} catégories.`
  }),
  ...issuesByCode("ids", {
    unknown_character: "Un de ces personnages n'est plus dans ce monde."
  })
}

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du monde est manquant ou mal renseigné."
  )
  const bodyData = await validBody(event, patchCharactersSchema)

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
