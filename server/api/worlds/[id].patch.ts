import { serverSupabaseClient } from "#supabase/server"
import { postWorldSchema, type World } from "@@/models/World"

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du monde est manquant ou mal renseigné."
  )
  const { data: bodyData, error: bodyError } = await readValidatedBody(event, (body) =>
    postWorldSchema.safeParse(body)
  )

  if (bodyError) throw invalidBodyError(bodyError)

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
