import { postRelationshipMapSchema, type RelationshipMap } from "@@/models/RelationshipMaps"

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)
  const { worldId, ...map } = await validBody(event, postRelationshipMapSchema)

  const { data, error } = await client
    .from("relationship_maps")
    .insert({ ...map, world_id: worldId } as never)
    .select(MAP_FIELDS)
    .single<RelationshipMap>()

  if (error) throw mapWriteError(error)

  return data
})
