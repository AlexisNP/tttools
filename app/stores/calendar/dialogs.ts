import type { CalendarEvent } from "@@/models/CalendarEvent"
import { salvagedEvent } from "#shared/utils/calendar"
import type { ShownCharacterDate } from "./characters"
import type { CalendarEventEditing } from "./eventEditing"
import type { CalendarStructure } from "./structure"
import type { CalendarView } from "./view"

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
   * Event details: one popover for the whole calendar, moved to the event button clicked.
   * Closing keeps the event so the popover can play its exit animation.
   */
  const isEventDetailsOpen = ref<boolean>(false)
  const detailsEvent = shallowRef<CalendarEvent | null>(null)
  const detailsCharacter = shallowRef<ShownCharacterDate | null>(null)
  const detailsAnchor = shallowRef<HTMLElement | null>(null)

  function openEventDetails(event: CalendarEvent, anchor: HTMLElement) {
    detailsEvent.value = event
    detailsCharacter.value = null
    detailsAnchor.value = anchor
    isEventDetailsOpen.value = true
  }

  function openCharacterDetails(shown: ShownCharacterDate, anchor: HTMLElement) {
    detailsEvent.value = null
    detailsCharacter.value = shown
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

  function toggleCharacterDetails(shown: ShownCharacterDate, anchor: HTMLElement) {
    if (isEventDetailsOpen.value && detailsAnchor.value === anchor) closeEventDetails()
    else openCharacterDetails(shown, anchor)
  }

  // Another month, year or view: the event buttons are replaced, so the details go too
  watch([currentMonth, currentYear, () => currentConfig.value.viewType], () => {
    if (isEventDetailsOpen.value) closeEventDetails()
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
    isEventDetailsOpen,
    detailsEvent,
    detailsCharacter,
    detailsAnchor,
    openEventDetails,
    openCharacterDetails,
    closeEventDetails,
    toggleEventDetails,
    toggleCharacterDetails,
    salvageEvent,
    deleteListedEvent,
    isEditCalendarOpen,
    toggleEditCalendar
  }
}
