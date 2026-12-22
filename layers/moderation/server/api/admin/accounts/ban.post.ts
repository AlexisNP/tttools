import { serverSupabaseClient } from "#supabase/server"
import {
  banIssues,
  banSchema,
  richTextLength,
  type ModerationHistoryLine
} from "@@/models/Moderation"

export default defineEventHandler(async (event) => {
  await requireModerator(event)
  const { data: body, error: bodyError } = await readValidatedBody(event, (body) =>
    banSchema.safeParse(body)
  )
  if (bodyError) throw invalidBodyError(bodyError)

  const issues = banIssues(body)
  if (issues.length) throw moderationIssuesError(issues)

  const client = await serverSupabaseClient(event)
  const { data, error } = await client
    .rpc("ban_account", {
      account: body.accountId,
      chosen_reasons: body.reasons,
      days: body.days,
      ban_note: richTextLength(body.note) ? body.note : null
    } as never)
    .select(MODERATION_ACTION_FIELDS)
    .single<ModerationHistoryLine>()

  if (error) throw accountDatabaseError(error)
  return data
})
