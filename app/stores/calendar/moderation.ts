import type { ContentTarget } from "@@/models/Moderation"
import type { CalendarEvents } from "./events"
import type { CalendarStructure } from "./structure"

export function useCalendarModeration({
  activeCalendar,
  baseEvents
}: Pick<CalendarStructure, "activeCalendar"> & Pick<CalendarEvents, "baseEvents">) {
  function setReviewRequested(target: ContentTarget, targetId: number, reviewRequestedAt: string) {
    const calendar = activeCalendar.value
    if (target === "event") {
      const event = baseEvents.value.find((event) => event.id === targetId)
      if (event) event.moderation = { ...event.moderation, reviewRequestedAt }
    } else if (target === "calendar" && calendar?.id === targetId) {
      calendar.moderation = { ...calendar.moderation, reviewRequestedAt }
    } else if (target === "world" && calendar?.worldId === targetId) {
      calendar.worldModeration = { ...calendar.worldModeration, reviewRequestedAt }
    }
  }

  return { setReviewRequested }
}
