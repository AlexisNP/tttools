import { characterSectionOrderSchema } from "@@/models/Characters"

const ORDER_ERRORS = issuesByCode("ids", {
  unknown_section: "La liste des sections n'est plus à jour. Rechargez la page."
})

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du personnage est manquant ou mal renseigné."
  )
  const bodyData = await validBody(event, characterSectionOrderSchema)

  const { error } = await client.rpc("order_character_sections", {
    target_character: params.id,
    section_ids: bodyData.ids
  } as never)

  if (error) {
    throw knownIssueError(ORDER_ERRORS[error.message], "Les sections n'ont pas pu être déplacées.")
  }

  return { ids: bodyData.ids }
})
