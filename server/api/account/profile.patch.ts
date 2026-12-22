import { serverSupabaseClient, serverSupabaseUser } from "#supabase/server"
import { profileIssues, profileSchema, toProfileName, type OwnProfile } from "@@/models/Profile"

export default defineEventHandler(async (event) => {
  const user = await serverSupabaseUser(event)
  if (!user) throw accountForbiddenError()

  const client = await serverSupabaseClient(event)
  await assertCanPost(client)

  const { data: body, error: bodyError } = await readValidatedBody(event, (body) =>
    profileSchema.safeParse(body)
  )
  if (bodyError) throw invalidBodyError(bodyError)

  const name = toProfileName(body.name)
  const issues = profileIssues(name)
  if (issues.length) throw profileIssuesError(issues)

  const { error: updateError } = await client
    .from("profiles")
    .update({ name } as never)
    .eq("user_id", user.sub)
  if (updateError?.message === "name_removed") {
    throw profileIssuesError([{ code: "name_removed", field: "name" }])
  }
  if (updateError) throw unknownError()

  const { data, error } = await client.rpc("my_profile")
  if (error || !data) throw unknownError()
  return data as OwnProfile
})
