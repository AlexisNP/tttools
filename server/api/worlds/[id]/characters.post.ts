import { CATEGORY_MAX } from "@@/models/Category"
import { importCharactersSchema } from "@@/models/CharacterExport"
import { CHARACTERS_MAX } from "@@/models/Characters"

const IMPORT_ERRORS = {
  ...issuesByCode("id", {
    world_not_found: "Ce monde n'existe pas ou ne vous appartient pas."
  }),
  ...issuesByCode("characters", {
    unknown_target:
      "Un calendrier ou un personnage de ce monde a été supprimé pendant la préparation de l'import."
  })
}

const LIMIT_ERRORS: Record<string, RequestIssue> = {
  characters: {
    path: ["characters"],
    code: "too_many_rows",
    message: `Un monde a au plus ${CHARACTERS_MAX} personnages.`
  },
  character_categories: {
    path: ["categories"],
    code: "too_many_rows",
    message: `Un monde a au plus ${CATEGORY_MAX} catégories de personnages.`
  }
}

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du monde est manquant ou mal renseigné."
  )
  const bodyData = await validBody(event, importCharactersSchema)

  const { data, error } = await client.rpc("import_characters", {
    target_world: params.id,
    new_categories: bodyData.categories,
    new_characters: bodyData.characters
  } as never)

  if (error) {
    const issue =
      error.message === "too_many_rows"
        ? LIMIT_ERRORS[error.details]
        : IMPORT_ERRORS[error.code === "42501" ? "unknown_target" : error.message]
    throw knownIssueError(issue, "Les personnages n'ont pas pu être importés.")
  }

  return { ids: data as number[] }
})
