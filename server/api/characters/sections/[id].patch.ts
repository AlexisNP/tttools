import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"
import { characterSectionPatchSchema, type CharacterSection } from "@@/models/Characters"

const paramsSchema = z.object({
  id: z.coerce.number().positive().int()
})

export default defineEventHandler(async (event) => {
  await assertSignedIn(event)

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const { data: params, error: paramsError } = await getValidatedRouterParams(
    event,
    paramsSchema.safeParse
  )
  const { data: bodyData, error: bodyError } = await readValidatedBody(event, (body) =>
    characterSectionPatchSchema.safeParse(body)
  )

  if (paramsError) {
    throw validationError(
      schemaIssues(paramsError),
      "L'identifiant de la section est manquant ou mal renseigné."
    )
  }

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
