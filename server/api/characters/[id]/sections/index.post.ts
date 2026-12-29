import { serverSupabaseClient } from "#supabase/server"
import { characterSectionSchema, type CharacterSection } from "@@/models/Characters"

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant du personnage est manquant ou mal renseigné."
  )
  const { data: bodyData, error: bodyError } = await readValidatedBody(event, (body) =>
    characterSectionSchema.safeParse(body)
  )

  if (bodyError) throw invalidBodyError(bodyError)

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
