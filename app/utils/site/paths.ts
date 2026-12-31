export function siteHref(path: string, siteUrl: string): string {
  return new URL(path, siteUrl).href
}

export function calendarPath(shortId: string | undefined): string {
  return `/calendars/${encodeURIComponent(shortId ?? "")}`
}

export function characterPath(shortId: string): string {
  return `/characters/${encodeURIComponent(shortId)}`
}

export function mapPath(shortId: string): string {
  return `/maps/${encodeURIComponent(shortId)}`
}
