import { characterSectionSchema, type CharacterSection } from "@@/models/Characters"

export default defineEventHandler(async (event) => {
  const client = await postingClient(event)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du personnage est manquant ou mal renseigné."
  )
  const bodyData = await validBody(event, characterSectionSchema)

  const { data: last, error: lastError } = await client
    .from("character_sections")
    .select("position")
    .eq("character_id", params.id)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle<{ position: number }>()

  if (lastError) throw unknownError()

  const { data, error } = await client
    .from("character_sections")
    .insert({
      ...bodyData,
      character_id: params.id,
      position: last ? last.position + 1 : 0
    } as never)
    .select(SECTION_FIELDS)
    .single<CharacterSection>()

  if (error) throw sectionWriteError(error)

  return data
})
