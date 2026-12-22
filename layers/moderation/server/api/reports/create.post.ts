import { serverSupabaseClient, serverSupabaseUser } from "#supabase/server"
import { reportIssues, reportSchema, type ContentReport } from "@@/models/Moderation"

export default defineEventHandler(async (event) => {
  const user = await serverSupabaseUser(event)
  if (!user) throw forbiddenError("Connectez-vous pour signaler un contenu.")

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const { data: body, error: bodyError } = await readValidatedBody(event, (body) =>
    reportSchema.safeParse(body)
  )
  if (bodyError) throw invalidBodyError(bodyError)

  const issues = reportIssues(body)
  if (issues.length) throw reportIssuesError(issues)

  const { data, error } = await client
    .from("content_reports")
    .insert({
      target: body.target,
      ...(body.target === "account" ? { owner_id: body.accountId } : { target_id: body.targetId }),
      reason: body.reason,
      details: body.details || null
    } as never)
    .select(REPORT_FIELDS)
    .single<ContentReport>()

  if (error) throw reportDatabaseError(error, body.target)
  return data
})
