import {
  BAN_DAYS,
  BAN_REASONS,
  REASON_GROUPS,
  banIssues,
  richTextLength,
  type AccountBan,
  type BanReason,
  type BanRequest,
  type ModerationIssue
} from "@@/models/Moderation"

const DAY = 24 * 60 * 60 * 1000

export const BAN_REASON_GROUPS = ["respect", "hate", "content", "spam"] as const
export type BanReasonGroup = (typeof BAN_REASON_GROUPS)[number]

export const DEFINITIVE = "definitive"
export type BanDuration = `${(typeof BAN_DAYS)[number]}` | typeof DEFINITIVE

export interface FormBan {
  reasons: BanReason[]
  duration: BanDuration | ""
  note: string
}

export type FormBanIssue =
  | { code: ModerationIssue["code"]; field: "reasons" | "note" }
  | { code: "duration_required"; field: "duration" }

function toDuration({ expiresAt, createdAt }: AccountBan): FormBan["duration"] {
  if (!expiresAt) return DEFINITIVE
  const length = Math.round((Date.parse(expiresAt) - Date.parse(createdAt)) / DAY)
  const days = BAN_DAYS.find((value) => value === length)
  return days ? `${days}` : ""
}

export function toFormBan(ban: AccountBan | null): FormBan {
  if (!ban) return { reasons: [], duration: "", note: "" }
  return {
    reasons: BAN_REASONS.filter((reason) => ban.reasons.includes(reason)),
    duration: toDuration(ban),
    note: ban.note ?? ""
  }
}

export function withGroupReasons(
  form: FormBan,
  group: BanReasonGroup,
  picked: readonly string[]
): FormBan {
  const inGroup = REASON_GROUPS[group] as readonly BanReason[]
  return {
    ...form,
    reasons: BAN_REASONS.filter((reason) =>
      inGroup.includes(reason) ? picked.includes(reason) : form.reasons.includes(reason)
    )
  }
}

export function toBan(accountId: string, form: FormBan): BanRequest {
  return {
    accountId,
    reasons: form.reasons,
    days: form.duration === DEFINITIVE ? null : Number(form.duration),
    ...(richTextLength(form.note) ? { note: form.note } : {})
  }
}

export function formBanIssues(form: FormBan): FormBanIssue[] {
  const issues = banIssues(form) as Extract<FormBanIssue, { field: "reasons" | "note" }>[]
  return [
    ...issues.filter(({ field }) => field === "reasons"),
    ...(form.duration ? [] : [{ code: "duration_required", field: "duration" } as const]),
    ...issues.filter(({ field }) => field === "note")
  ]
}

export function isSameFormBan(a: FormBan, b: FormBan): boolean {
  const noteOf = ({ note }: FormBan) => (richTextLength(note) ? note : "")
  return (
    a.reasons.join() === b.reasons.join() && a.duration === b.duration && noteOf(a) === noteOf(b)
  )
}
