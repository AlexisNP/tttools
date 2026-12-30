import type { World } from "@@/models/World"
import { postWorldSchema } from "@@/models/World"

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)
  const bodyData = await validBody(event, postWorldSchema)

  try {
    const { data, error } = await client
      .from("worlds")
      .insert({
        name: bodyData.name,
        description: bodyData.description,
        color: bodyData.color,
        scene: bodyData.scene,
        state: bodyData.state,
        gm_id: bodyData.gmId
      } as never)
      .select(WORLD_FIELDS)
      .single<World>()

    if (error) throw error

    return data
  } catch (error) {
    throw writeError(error)
  }
})
