import type { CalendarEvent } from "@@/models/CalendarEvent"
import { eventCategories, shownPrivateCategories } from "@@/models/Category"

export function usePrivateCategoriesText() {
  const { t, locale } = useI18n()

  return (
    event: Pick<CalendarEvent, "category" | "secondaryCategories">,
    key: "hiddenByCategoryTooltip" | "privateByCategory"
  ): string => {
    const names = shownPrivateCategories(eventCategories(event)).map(({ name }) => name)
    const category = new Intl.ListFormat(locale.value, { type: "conjunction" }).format(names)
    return t(`entity.calendar.event.${key}`, { category }, names.length)
  }
}
