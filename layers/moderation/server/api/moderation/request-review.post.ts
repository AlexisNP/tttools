import { serverSupabaseClient, serverSupabaseUser } from "#supabase/server"
import { reviewRequestSchema, type ModerationHistoryLine } from "@@/models/Moderation"

export default defineEventHandler(async (event) => {
  const user = await serverSupabaseUser(event)
  if (!user) throw forbiddenError("Connectez-vous pour demander une nouvelle vérification.")

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const { data: body, error: bodyError } = await readValidatedBody(event, (body) =>
    reviewRequestSchema.safeParse(body)
  )
  if (bodyError) throw invalidBodyError(bodyError)

  const { data, error } = await client
    .rpc("request_review", { item_target: body.target, item_id: body.targetId } as never)
    .select(MODERATION_ACTION_FIELDS)
    .single<ModerationHistoryLine>()

  if (error) throw reviewRequestDatabaseError(error)
  return data
})
