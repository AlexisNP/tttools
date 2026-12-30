import { postWorldSchema, type World } from "@@/models/World"

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du monde est manquant ou mal renseigné."
  )
  const bodyData = await validBody(event, postWorldSchema)

  try {
    const { data, error } = await client
      .from("worlds")
      .update({
        name: bodyData.name,
        description: bodyData.description,
        state: bodyData.state,
        gm_id: bodyData.gmId,
        color: bodyData.color,
        scene: bodyData.scene
      } as never)
      .eq("id", params.id)
      .select(WORLD_FIELDS)
      .single<World>()

    if (error) throw error

    return data
  } catch {
    throw unknownError()
  }
})
