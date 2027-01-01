import type { RelationshipTarget } from "@@/models/Relationships"
import { calendarPath, characterPath } from "~/utils/site/paths"

export function targetLink(
  { type, id, shortId, event }: RelationshipTarget,
  readOnly: boolean
): string | undefined {
  if (type === "character") {
    if (!readOnly) return `/my/characters/${id}`
    return shortId && characterPath(shortId)
  }
  if (!event) return undefined

  const { calendar, date, isOrphaned } = event
  if (isOrphaned && !readOnly) return `/my/calendars/${calendar.id}/events/orphans`
  const path = readOnly ? calendarPath(calendar.shortId) : `/my/calendars/${calendar.id}`
  return `${path}?day=${date.day}&month=${date.month}&year=${date.year}`
}
