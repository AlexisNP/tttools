import { characterCategoriesSchema } from "@@/models/Characters"

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du monde est manquant ou mal renseigné."
  )
  const bodyData = await validBody(event, characterCategoriesSchema)

  const { error } = await client.rpc("update_character_categories", {
    target_world: params.id,
    new_categories: toCategoryRows(bodyData.categories)
  } as never)

  if (error) throw characterCategoriesError(error.message)

  return { data: await characterCategories(client, params.id) }
})
