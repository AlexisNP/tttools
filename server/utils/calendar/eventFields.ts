import type { CalendarEvent } from "@@/models/CalendarEvent"
import { isSecretCategory } from "@@/models/Category"

/** Columns of an event as the app reads it (`CalendarEvent`), for Supabase selects */
export const EVENT_FIELDS = `
  id,
  title,
  description,
  location,
  hidden,
  startDate:start_date,
  endDate:end_date,
  wiki,
  repeat,
  orphaned,
  removedMonths:removed_months,
  moderation,
  category:calendar_event_categories!calendar_events_category_fkey (${CATEGORY_FIELDS}),
  categoryLinks:calendar_event_categories_links (secret, category:calendar_event_categories (${CATEGORY_FIELDS}))
`

export type StoredEvent = Omit<CalendarEvent, "secondaryCategories"> & {
  categoryLinks: StoredCategoryLink[]
}

export function toSentEvent<T extends Pick<StoredEvent, "category" | "categoryLinks">>({
  category,
  categoryLinks,
  ...event
}: T) {
  const linked = toSentCategories(categoryLinks)
  const main = category ?? linked.find((other) => !isSecretCategory(other)) ?? null
  return {
    ...event,
    category: main,
    secondaryCategories: linked.filter(({ id }) => id !== main?.id)
  }
}
