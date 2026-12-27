import { serverSupabaseClient } from "#supabase/server"
import type { Announcement } from "@@/models/Announcement"

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)
  const { data, error } = await client
    .from("announcements")
    .select(ANNOUNCEMENT_FIELDS)
    .maybeSingle<Announcement>()

  if (error) throw unknownError()
  return { announcement: data }
})
