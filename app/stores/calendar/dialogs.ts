import type { CalendarEvent } from "@@/models/CalendarEvent"
import { salvagedEvent } from "#shared/utils/calendar"
import type { ShownCharacterDate } from "./characters"
import type { CalendarEventEditing } from "./eventEditing"
import type { CalendarStructure } from "./structure"
import type { CalendarView } from "./view"

export type CalendarDetails =
  { kind: "event"; event: CalendarEvent } | ({ kind: "character" } & ShownCharacterDate)

/** Which of the calendar's dialogs and popovers are open */
export function useCalendarDialogs({
  currentMonth,
  currentYear,
  currentConfig,
  frame,
  lastActiveEvent
}: Pick<CalendarView, "currentMonth" | "currentYear" | "currentConfig"> &
  Pick<CalendarStructure, "frame"> &
  Pick<CalendarEventEditing, "lastActiveEvent">) {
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
   * Details of an event or a character's date: one popover for the whole calendar, moved to the
   * button clicked. Closing keeps what it shows so the popover can play its exit animation.
   */
  const isDetailsOpen = ref<boolean>(false)
  const details = shallowRef<(CalendarDetails & { anchor: HTMLElement }) | null>(null)

  function openDetails(shown: CalendarDetails, anchor: HTMLElement) {
    details.value = { ...shown, anchor }
    isDetailsOpen.value = true
  }

  function closeDetails() {
    isDetailsOpen.value = false
  }

  function isShowingDetailsOf(button: HTMLElement | null): boolean {
    return isDetailsOpen.value && !!button && details.value?.anchor === button
  }

  /** Click on a button of the calendar: opens its details, or closes them if already open */
  function toggleDetails(shown: CalendarDetails, anchor: HTMLElement) {
    if (isShowingDetailsOf(anchor)) closeDetails()
    else openDetails(shown, anchor)
  }

  // Another month, year or view: the event buttons are replaced, so the details go too
  watch([currentMonth, currentYear, () => currentConfig.value.viewType], () => {
    if (isDetailsOpen.value) closeDetails()
  })

  /**
   * Opens the event dialog on an orphaned or broken event (the orphaned events page), with dates
   * that exist in place of the missing ones (see `salvagedEvent`): the GM moves it from there
   */
  function salvageEvent(event: CalendarEvent) {
    lastActiveEvent.value = salvagedEvent(structuredClone(toRaw(event)), frame.value)
    revealEditEventModal()
  }

  /** Opens the delete dialog on an event of the orphaned events page */
  function deleteListedEvent(event: CalendarEvent) {
    lastActiveEvent.value = structuredClone(toRaw(event))
    revealDeleteEventModal()
  }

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
    isDetailsOpen,
    details,
    openDetails,
    closeDetails,
    toggleDetails,
    isShowingDetailsOf,
    salvageEvent,
    deleteListedEvent,
    isEditCalendarOpen,
    toggleEditCalendar
  }
}
