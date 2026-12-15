import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { CalendarView } from "./view"

/** Which of the calendar's dialogs and popovers are open */
export function useCalendarDialogs({
  currentMonth,
  currentYear,
  currentConfig
}: Pick<CalendarView, "currentMonth" | "currentYear" | "currentConfig">) {
  const isAdvancedSearchOpen = ref<boolean>(false)

  function revealAdvancedSearch() {
    isAdvancedSearchOpen.value = true
  }

  const isEditEventModalOpen = ref<boolean>(false)

  function revealEditEventModal() {
    isEditEventModalOpen.value = true
  }

  const isDeleteEventModalOpen = ref<boolean>(false)

  function revealDeleteEventModal() {
    isDeleteEventModalOpen.value = true
  }

  /**
   * Event details: one popover for the whole calendar, moved to the event button clicked.
   * Closing keeps the event so the popover can play its exit animation.
   */
  const isEventDetailsOpen = ref<boolean>(false)
  const detailsEvent = shallowRef<CalendarEvent | null>(null)
  const detailsAnchor = shallowRef<HTMLElement | null>(null)

  function openEventDetails(event: CalendarEvent, anchor: HTMLElement) {
    detailsEvent.value = event
    detailsAnchor.value = anchor
    isEventDetailsOpen.value = true
  }

  function closeEventDetails() {
    isEventDetailsOpen.value = false
  }

  /** Click on an event button: opens its details, or closes them if they are already open */
  function toggleEventDetails(event: CalendarEvent, anchor: HTMLElement) {
    if (isEventDetailsOpen.value && detailsAnchor.value === anchor) closeEventDetails()
    else openEventDetails(event, anchor)
  }

  // Another month, year or view: the event buttons are replaced, so the details go too
  watch([currentMonth, currentYear, () => currentConfig.value.viewType], () => {
    if (isEventDetailsOpen.value) closeEventDetails()
  })

  /** The dialog editing the calendar (its months, eras, categories…), for its GM */
  const isEditCalendarOpen = ref<boolean>(false)

  function toggleEditCalendar(state: boolean) {
    isEditCalendarOpen.value = state
  }

  return {
    isAdvancedSearchOpen,
    revealAdvancedSearch,
    isEditEventModalOpen,
    revealEditEventModal,
    isDeleteEventModalOpen,
    revealDeleteEventModal,
    isEventDetailsOpen,
    detailsEvent,
    detailsAnchor,
    openEventDetails,
    closeEventDetails,
    toggleEventDetails,
    isEditCalendarOpen,
    toggleEditCalendar
  }
}
