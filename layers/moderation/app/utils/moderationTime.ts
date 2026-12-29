import type { AccountBan } from "@@/models/Moderation"
import { formatFullDay, formatFullDayTime } from "@/utils/text/dateTime"

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

export function relativeTime(iso: string, locale: string, now = Date.now()): string {
  const date = new Date(iso).getTime()
  if (Number.isNaN(date)) return ""
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" })
  const diff = date - now
  const size = Math.abs(diff)
  if (size < HOUR) return format.format(Math.round(diff / MINUTE), "minute")
  if (size < DAY) return format.format(Math.round(diff / HOUR), "hour")
  if (size < 30 * DAY) return format.format(Math.round(diff / DAY), "day")
  if (size < 365 * DAY) return format.format(Math.round(diff / (30 * DAY)), "month")
  return format.format(Math.round(diff / (365 * DAY)), "year")
}

export type DayOffset = "today" | "yesterday" | null

export function dayOffset(iso: string, now = new Date()): DayOffset {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (date.getTime() >= start && date.getTime() < start + DAY) return "today"
  if (date.getTime() >= start - DAY && date.getTime() < start) return "yesterday"
  return null
}

export function formatTime(iso: string, locale: string): string {
  return new Date(iso).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" })
}

export function formatDay(
  iso: string | null | undefined,
  locale: string,
  now = new Date()
): string {
  const date = new Date(iso ?? "")
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    ...(date.getFullYear() !== now.getFullYear() && { year: "numeric" })
  })
}

export function formatBanEnd(
  { expiresAt, createdAt }: Pick<AccountBan, "expiresAt" | "createdAt">,
  locale: string
): string {
  if (!expiresAt) return ""
  const isShort = Date.parse(expiresAt) - Date.parse(createdAt) < 2 * DAY
  return isShort ? formatFullDayTime(expiresAt, locale) : formatFullDay(expiresAt, locale)
}
