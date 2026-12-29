const DATE_TIME_FORMAT: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "numeric"
}

/**
 * A stored timestamp as the cards show it ("1 déc. 2026, 11:00"), in the reader's time zone.
 * Empty for a missing or unreadable one, which `Intl` would refuse with an error.
 */
export function formatDateTime(iso: string | null | undefined, locale: string): string {
  const date = new Date(iso ?? "")
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleString(locale, DATE_TIME_FORMAT)
}

export function formatFullDay(iso: string | null | undefined, locale: string): string {
  const date = new Date(iso ?? "")
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })
}

export function formatFullDayTime(iso: string | null | undefined, locale: string): string {
  const date = new Date(iso ?? "")
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleString(locale, { dateStyle: "long", timeStyle: "short" })
}
