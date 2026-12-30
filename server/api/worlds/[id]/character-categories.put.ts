import { serverSupabaseClient } from "#supabase/server"
import { characterCategoriesSchema } from "@@/models/Characters"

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
    characterCategoriesSchema.safeParse(body)
  )

  if (bodyError) throw invalidBodyError(bodyError)

  const { error } = await client.rpc("update_character_categories", {
    target_world: params.id,
    new_categories: toCategoryRows(bodyData.categories)
  } as never)

  if (error) throw characterCategoriesError(error.message)

  return { data: await characterCategories(client, params.id) }
})
