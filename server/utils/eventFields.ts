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
  secondaryCategories:calendar_event_categories!calendar_event_categories_links (${CATEGORY_FIELDS})
`
