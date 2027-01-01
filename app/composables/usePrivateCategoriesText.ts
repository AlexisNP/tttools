import type { CalendarEvent } from "@@/models/CalendarEvent"
import { eventCategories, shownPrivateCategories } from "@@/models/Category"

export function usePrivateCategoriesText() {
  const { t, locale } = useI18n()

  return (
    event: Pick<CalendarEvent, "category" | "secondaryCategories">,
    key: "hiddenByCategoryTooltip" | "makesPrivate"
  ): string => {
    const names = shownPrivateCategories(eventCategories(event)).map(({ name }) => capitalize(name))
    const categories = new Intl.ListFormat(locale.value, { type: "conjunction" }).format(names)
    return t(`entity.calendar.event.${key}`, { categories }, names.length)
  }
}
