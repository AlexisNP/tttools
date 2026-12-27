import { serverSupabaseClient } from "#supabase/server"
import { announcementIssues, announcementSchema, type Announcement } from "@@/models/Announcement"

export default defineEventHandler(async (event) => {
  await requireAnnouncer(event)
  const { data: body, error: bodyError } = await readValidatedBody(event, (body) =>
    announcementSchema.safeParse(body)
  )
  if (bodyError) throw invalidBodyError(bodyError)

  const issues = announcementIssues(body)
  if (issues.length) throw announcementIssuesError(issues)

  const client = await serverSupabaseClient(event)
  const { data, error } = await client
    .rpc("publish_announcement", {
      new_text_fr: body.textFr,
      new_text_en: body.textEn,
      duration_hours: body.hours
    } as never)
    .select(ANNOUNCEMENT_FIELDS)
    .single<Announcement>()

  if (error) throw error.message === "admins_only" ? forbiddenError() : unknownError()
  return data
})
