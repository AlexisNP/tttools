import { relationshipMapSchema, type RelationshipMap } from "@@/models/RelationshipMaps"

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant de la carte est manquant ou mal renseigné."
  )
  const bodyData = await validBody(event, relationshipMapSchema)

  const { data, error } = await client
    .from("relationship_maps")
    .update(bodyData as never)
    .eq("id", params.id)
    .select(MAP_FIELDS)
    .single<RelationshipMap>()

  if (error) throw unknownError()

  return data
})
