import { mapItemsSchema } from "@@/models/RelationshipMaps"

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant de la carte est manquant ou mal renseigné."
  )
  const bodyData = await validBody(event, mapItemsSchema)

  const { error } = await client.rpc("save_relationship_map_items", {
    target_map: params.id,
    items: toStoredMapItems(bodyData)
  } as never)
  if (error) throw mapItemsError(error)

  return null
})
