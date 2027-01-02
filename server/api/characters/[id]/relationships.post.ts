import { relationshipSchema } from "@@/models/Relationships"

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du personnage est manquant ou mal renseigné."
  )
  const { target, ...details } = await validBody(event, relationshipSchema)

  const { data, error } = await client
    .from("character_relationships")
    .insert({ ...details, ...toStoredTarget(target), character_id: params.id } as never)
    .select(RELATIONSHIP_FIELDS)
    .single<StoredRelationship>()

  if (error) throw relationshipWriteError(error)

  return toSentRelationships([data], await readEventDateWriters(client, [data]))[0]
})
