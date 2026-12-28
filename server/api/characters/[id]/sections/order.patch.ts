import { z } from "zod"
import { serverSupabaseClient } from "#supabase/server"
import { characterSectionOrderSchema } from "@@/models/Characters"

const paramsSchema = z.object({
  id: z.coerce.number().positive().int()
})

const ORDER_ERRORS = issuesByCode("ids", {
  unknown_section: "La liste des sections n'est plus à jour. Rechargez la page."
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
    characterSectionOrderSchema.safeParse(body)
  )

  if (paramsError) {
    throw validationError(
      schemaIssues(paramsError),
      "L'identifiant du personnage est manquant ou mal renseigné."
    )
  }

  if (bodyError) throw invalidBodyError(bodyError)

  const { error } = await client.rpc("order_character_sections", {
    target_character: params.id,
    section_ids: bodyData.ids
  } as never)

  if (error) {
    throw knownIssueError(ORDER_ERRORS[error.message], "Les sections n'ont pas pu être déplacées.")
  }

  return { ids: bodyData.ids }
})
