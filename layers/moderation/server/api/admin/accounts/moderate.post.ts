import { serverSupabaseClient } from "#supabase/server"
import { accountDecisionSchema, type ModerationHistoryLine } from "@@/models/Moderation"

export default defineEventHandler(async (event) => {
  await requireModerator(event)
  const { data: body, error: bodyError } = await readValidatedBody(event, (body) =>
    accountDecisionSchema.safeParse(body)
  )
  if (bodyError) throw invalidBodyError(bodyError)

  const client = await serverSupabaseClient(event)
  const { data, error } = await client
    .rpc("moderate_account", { account: body.accountId, chosen_action: body.action } as never)
    .select(MODERATION_ACTION_FIELDS)
    .single<ModerationHistoryLine>()

  if (error) throw accountDatabaseError(error)
  return data
})
