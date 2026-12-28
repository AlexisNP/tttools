import { serverSupabaseClient } from "#supabase/server"
import { characterSectionPatchSchema, type CharacterSection } from "@@/models/Characters"

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const params = validParams(
    event,
    idParamsSchema,
    "L'identifiant de la section est manquant ou mal renseigné."
  )
  const { data: bodyData, error: bodyError } = await readValidatedBody(event, (body) =>
    characterSectionPatchSchema.safeParse(body)
  )

  if (bodyError) throw invalidBodyError(bodyError)

  const { data, error } = await client
    .from("character_sections")
    .update(bodyData as never)
    .eq("id", params.id)
    .select(SECTION_FIELDS)
    .single<CharacterSection>()

  if (error) throw unknownError()

  return data
})
