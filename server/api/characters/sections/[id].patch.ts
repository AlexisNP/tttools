import { characterSectionPatchSchema, type CharacterSection } from "@@/models/Characters"

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant de la section est manquant ou mal renseigné."
  )
  const bodyData = await validBody(event, characterSectionPatchSchema)

  const { data, error } = await client
    .from("character_sections")
    .update(bodyData as never)
    .eq("id", params.id)
    .select(SECTION_FIELDS)
    .single<CharacterSection>()

  if (error) throw unknownError()

  return data
})
