import { serverSupabaseClient } from "#supabase/server"
import type { World } from "@@/models/World"
import { postWorldSchema } from "@@/models/World"

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)
  const { data: bodyData, error: schemaError } = await readValidatedBody(event, (body) =>
    postWorldSchema.safeParse(body)
  )

  if (schemaError) throw invalidBodyError(schemaError)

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
