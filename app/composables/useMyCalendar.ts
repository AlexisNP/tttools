import type { Calendar } from "@@/models/CalendarConfig"

/**
 * The GM's calendar of a `/my/calendars/[id]` page, loaded in full and set as the store's
 * active calendar. Leaving for the home page when the user logs out.
 *
 * Every watcher is set up before the `await`: after it, a composable has lost the component it
 * runs in. The server render does run watchers' first call, but never calls them again when the
 * data comes in, so the store is filled once the fetch is done: the page then renders the same
 * calendar on the server and in the browser.
 */
export async function useMyCalendar(id: string) {
  useLeaveOnSignOut()

  // The calendar edit dialog reads the calendar back through this key (see EditActiveCalendar)
  const fetched = useLazyFetch<{ data: Calendar }>("/api/calendars/query", {
    key: "active-calendar",
    query: {
      id,
      full: true
    }
  })
  const { data: calendar, status, error } = fetched

  watch(error, (failure) => throwLoadError(failure, "Calendar not loaded"))

  const { setActiveCalendar } = useCalendar()
  watch(
    [calendar],
    () => {
      if (calendar.value?.data) {
        setActiveCalendar(calendar.value?.data)
      }
    },
    { immediate: true }
  )

  await fetched

  if (import.meta.server) {
    throwLoadError(error.value, "Calendar not loaded")
    if (calendar.value?.data) setActiveCalendar(calendar.value.data)
  }

  return { calendar, status }
}
