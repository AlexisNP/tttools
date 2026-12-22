import { serverSupabaseClient } from "#supabase/server"
import {
  moderationIssues,
  moderationSchema,
  type ModerationHistoryLine
} from "@@/models/Moderation"

export default defineEventHandler(async (event) => {
  await requireModerator(event)
  const { data: body, error: bodyError } = await readValidatedBody(event, (body) =>
    moderationSchema.safeParse(body)
  )
  if (bodyError) throw invalidBodyError(bodyError)

  const issues = moderationIssues(body)
  if (issues.length) throw moderationIssuesError(issues)

  const client = await serverSupabaseClient(event)
  const { data, error } = await client
    .rpc("moderate", {
      item_target: body.target,
      item_id: body.targetId,
      chosen_action: body.action,
      action_note: body.note ?? null
    } as never)
    .select(MODERATION_ACTION_FIELDS)
    .single<ModerationHistoryLine>()

  if (error) throw moderateDatabaseError(error)
  return data
})
