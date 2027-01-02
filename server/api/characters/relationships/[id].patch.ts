import { relationshipPatchSchema } from "@@/models/Relationships"

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant de la relation est manquant ou mal renseigné."
  )
  const { target, ...details } = await validBody(event, relationshipPatchSchema)

  const { data, error } = await client
    .from("character_relationships")
    .update({ ...details, ...(target && toStoredTarget(target)) } as never)
    .eq("id", params.id)
    .select(RELATIONSHIP_FIELDS)
    .single<StoredRelationship>()

  if (error) throw relationshipWriteError(error)

  return toSentRelationships([data], await readEventDateWriters(client, [data]))[0]
})
