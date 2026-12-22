import type { SupabaseClient } from "@supabase/supabase-js"

export const PERSON_FIELDS = "id, username, profile:profiles (name)"

export const BAN_FIELDS = "reasons, note, expiresAt:expires_at, createdAt:created_at"

export const REPORT_FIELDS = `
  id,
  target,
  targetId:target_id,
  reason,
  details,
  status,
  createdAt:created_at
`

export const MODERATION_ACTION_FIELDS = `
  id,
  action,
  target,
  targetId:target_id,
  note,
  banReasons:ban_reasons,
  banExpiresAt:ban_expires_at,
  removedName:removed_name,
  createdAt:created_at
`

export const ITEM_REPORT_FIELDS = `
  ${REPORT_FIELDS},
  snapshot,
  resolvedAt:resolved_at,
  reporter:users!content_reports_reporter_id_fkey (${PERSON_FIELDS})
`

export const HISTORY_FIELDS = `
  ${MODERATION_ACTION_FIELDS},
  actor:users!moderation_actions_actor_id_fkey (${PERSON_FIELDS}),
  owner:users!moderation_actions_owner_id_fkey (${PERSON_FIELDS}),
  world:worlds (id, name),
  calendar:calendars (id, shortId:short_id, name),
  event:calendar_events (id, title)
`

const REVIEW_QUEUES = {
  waiting: "review_status.eq.pending",
  edited: "and(review_status.eq.approved,edited_since_review.is.true)"
}

export function reviewQueueQuery(
  client: SupabaseClient,
  queues: (keyof typeof REVIEW_QUEUES)[],
  fields: string,
  options?: { count?: "exact"; head?: boolean }
) {
  return client
    .from("calendars")
    .select(fields, options)
    .eq("state", "published")
    .is("moderation_hidden_at", null)
    .eq("world.state", "published")
    .is("world.moderation_hidden_at", null)
    .not("owner_banned", "is", true)
    .or(queues.map((queue) => REVIEW_QUEUES[queue]).join(","))
}

export function searchAccounts(client: SupabaseClient, text: string) {
  const pattern = `%${text.replace(/[\\%_]/g, "\\$&")}%`
  const quoted = `"${pattern.replace(/[\\"]/g, "\\$&")}"`
  return client
    .from("users")
    .select(`${PERSON_FIELDS}, ban:account_bans (${BAN_FIELDS}), named:profiles (user_id)`, {
      count: "exact"
    })
    .is("ban.is_active", true)
    .ilike("named.name", pattern)
    .or(`username.ilike.${quoted},named.not.is.null`)
}
