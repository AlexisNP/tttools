import { serverSupabaseClient } from "#supabase/server"
import { unbanSchema, type ModerationHistoryLine } from "@@/models/Moderation"

export default defineEventHandler(async (event) => {
  await requireModerator(event)
  const { data: body, error: bodyError } = await readValidatedBody(event, (body) =>
    unbanSchema.safeParse(body)
  )
  if (bodyError) throw invalidBodyError(bodyError)

  const client = await serverSupabaseClient(event)
  const { data, error } = await client
    .rpc("unban_account", { account: body.accountId } as never)
    .select(MODERATION_ACTION_FIELDS)
    .single<ModerationHistoryLine>()

  if (error) throw accountDatabaseError(error)
  return data
})
