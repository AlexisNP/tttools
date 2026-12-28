import type { SupabaseClient } from "@supabase/supabase-js"
import type { AccountStatus } from "@@/models/Moderation"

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
  event:calendar_events (id, title),
  character:characters (id, name)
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
    .eq("list_on_explore", true)
    .is("moderation_hidden_at", null)
    .eq("world.state", "published")
    .is("world.moderation_hidden_at", null)
    .not("owner_banned", "is", true)
    .or(queues.map((queue) => REVIEW_QUEUES[queue]).join(","))
}

export function accountsQuery(
  client: SupabaseClient,
  { status, q }: { status: AccountStatus; q?: string }
) {
  const join = status === "banned" ? "!inner" : ""
  const fields = `${PERSON_FIELDS}, ban:account_bans${join} (${BAN_FIELDS})`
  const accounts = client
    .from("users")
    .select(q ? `${fields}, named:profiles (user_id)` : fields, { count: "exact" })
    .is("ban.is_active", true)
    .order("ban(createdAt)", { ascending: false, nullsFirst: false })
    .order("username")
    .order("id")
  if (!q) return accounts

  const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`
  const quoted = `"${pattern.replace(/[\\"]/g, "\\$&")}"`
  return accounts.ilike("named.name", pattern).or(`username.ilike.${quoted},named.not.is.null`)
}
