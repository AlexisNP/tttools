import { defineStore } from "pinia"
import { useCalendarStructure } from "./calendar/structure"
import { useCalendarEras } from "./calendar/eras"
import { useCalendarSeasons } from "./calendar/seasons"
import { useCalendarDisplay } from "./calendar/display"
import { useCalendarDates } from "./calendar/dates"
import { useCalendarView } from "./calendar/view"
import { useCalendarEvents } from "./calendar/events"
import { computed, ref, shallowRef } from "vue"
import type { Calendar } from "@@/models/CalendarConfig"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { sortEras } from "@@/models/Era"
import { sortSeasons } from "@@/models/Season"

export type { MoonOnDay } from "./calendar/display"
export type { CalendarViewType } from "./calendar/view"

export const useCalendar = defineStore("calendar", () => {
  const {
    activeCalendar,
    isReadOnly,
    setReadStatus,
    months,
    leapRules,
    seasons,
    eras,
    moons,
    categories,
    weekdays,
    weekStart,
    weekLength,
    hasWeeks,
    defaultDate,
    frame,
    sortedMonths,
    monthsPerYear,
    getMonthDays,
    getYearDays,
    isLeapYear,
    getVisibleMonths,
    getMonthName,
    getWeekday,
    getWeekdayName
  } = useCalendarStructure()
  const {
    hasEras,
    spans,
    getEraYear,
    formatEraYear,
    formatYear,
    getEraYears,
    formatEraYears,
    getEraMarks,
    isShortYear
  } = useCalendarEras({ eras, frame, getMonthDays })
  const { hasSeasons, getSeason, getSeasonStarts } = useCalendarSeasons({
    seasons,
    frame,
    getMonthDays
  })
  const {
    hideMoons,
    setHideMoons,
    isGuestPreview,
    setGuestPreview,
    shownMoons,
    hasMoons,
    getMoonPhases,
    shownCategories
  } = useCalendarDisplay({ activeCalendar, moons, categories, frame })
  const {
    getFormattedDateTitle,
    fitDate,
    shiftDate,
    convertDateToDays,
    getDifferenceInDays,
    areDatesIdentical,
    compareDates,
    getRelativeString,
    getDurationString
  } = useCalendarDates({ frame, weekLength, getMonthName, getWeekdayName, formatYear })
  const {
    currentConfig,
    viewTypeOptions,
    setViewType,
    getViewTypeTitle,
    currentDate,
    currentRPGDate,
    currentMonthData,
    currentMonthDays,
    currentSeason,
    currentSeasonStarts,
    currentEraMarks,
    currentEraYears,
    currentMonth,
    currentYear,
    viewBounds,
    params,
    selectedDate,
    selectDate,
    sidebarDate,
    setSidebarDate,
    getShareUrl,
    incrementViewMonth,
    decrementViewMonth,
    setViewMonth,
    incrementViewYear,
    decrementViewYear,
    jumpToDate,
    jumpToDefaultDate,
    placeView
  } = useCalendarView({
    activeCalendar,
    defaultDate,
    frame,
    sortedMonths,
    monthsPerYear,
    getMonthDays,
    getMonthName,
    formatYear,
    getEraYears,
    formatEraYears,
    getEraMarks,
    getSeason,
    getSeasonStarts,
    fitDate
  })
  const {
    baseEvents,
    orphanedEvents,
    allEvents,
    currentEvents,
    hasEventOn,
    isDateDuringEvent,
    nearestOccurrence,
    findEventOutsideView
  } = useCalendarEvents({
    frame,
    categories,
    defaultDate,
    isGuestPreview,
    compareDates,
    convertDateToDays,
    currentConfig,
    viewBounds
  })

  function setActiveCalendar(calendarData: Calendar) {
    if (!calendarData.id) return

    // Another calendar: the guest preview was for the last one (the same one is only reloaded)
    const isAnotherCalendar = activeCalendar.value?.id !== calendarData.id
    if (isAnotherCalendar) isGuestPreview.value = false

    activeCalendar.value = {
      id: calendarData.id,
      shortId: calendarData.shortId,
      name: calendarData.name,
      isPublic: calendarData.state === "published" && calendarData.world?.state === "published",
      today: calendarData.today,
      gmId: calendarData.world?.gmId,
      worldName: calendarData.world?.name
    }

    setReadStatus(activeCalendar.value.gmId!)

    months.value = calendarData.months
    leapRules.value = calendarData.leapRules ?? []
    // Missing in older data: no seasons
    seasons.value = sortSeasons(calendarData.seasons ?? [])
    // Missing in older data: no eras
    eras.value = sortEras(calendarData.eras ?? [])
    // Missing when the calendar was loaded without them: no moons
    moons.value = calendarData.moons ?? []
    // Missing in older data: no weeks
    weekdays.value = calendarData.weekdays ?? []
    weekStart.value = calendarData.weekStart ?? 0

    placeView(isAnotherCalendar)

    baseEvents.value = calendarData.events
    categories.value = calendarData.categories
  }

  /**
   * State for advanced search modal
   */
  const isAdvancedSearchOpen = ref<boolean>(false)

  function revealAdvancedSearch() {
    isAdvancedSearchOpen.value = true
  }

  /**
   * State for event modal edition
   */
  const isEditEventModalOpen = ref<boolean>(false)

  function revealEditEventModal() {
    isEditEventModalOpen.value = true
  }

  /**
   * State for event modal deletion
   */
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

  /**
   * EVENT CREATION FUNCTIONS
   */
  const lastActiveEvent = ref<CalendarEvent | null>()
  const isCreatingEvent = ref<boolean>(false)
  const isUpdatingEvent = ref<boolean>(false)
  const isDeletingEvent = ref<boolean>(false)
  const isDraggingEvent = ref<boolean>(false)
  const operationInProgress = computed<boolean>(
    () => isCreatingEvent.value || isUpdatingEvent.value || isDeletingEvent.value
  )
  let abortController: AbortController | null = null

  /**
   * Dummy event to hold creation data
   */
  const eventSkeleton = ref<CalendarEvent>({
    title: "",
    startDate: defaultDate.value,
    hidden: false
  })

  /**
   * Resets the dummy event data
   */
  function resetSkeleton() {
    eventSkeleton.value = { title: "", startDate: defaultDate.value, hidden: false }
  }

  /**
   * Submits the skeleton event and creates a real event from its data
   *
   * We assume it's been sanitized by the caller
   */
  async function submitSkeleton() {
    abortController = new AbortController()
    isCreatingEvent.value = true

    try {
      const res = await $fetch("/api/calendars/events/create", {
        method: "POST",
        body: { event: eventSkeleton.value, calendarId: activeCalendar.value?.id },
        signal: abortController.signal
      })

      baseEvents.value.push(res)
    } catch (err) {
      // A request cancelled by the user is not an error; anything else goes to the form
      if (!abortController?.signal.aborted) throw err
    } finally {
      abortController = null
      isCreatingEvent.value = false
    }
  }

  async function updateEventFromSkeleton() {
    abortController = new AbortController()
    isUpdatingEvent.value = true

    try {
      const res = await $fetch(`/api/calendars/events/${eventSkeleton.value.id}`, {
        method: "PATCH",
        body: { event: eventSkeleton.value, calendarId: activeCalendar.value?.id },
        signal: abortController.signal
      })

      const eventIndex = baseEvents.value.findIndex((e) => e.id === eventSkeleton.value.id)
      baseEvents.value[eventIndex] = res

      return res
    } finally {
      abortController = null
      isUpdatingEvent.value = false
    }
  }

  async function deleteEventFromSkeleton() {
    abortController = new AbortController()
    isDeletingEvent.value = true

    try {
      await $fetch(`/api/calendars/events/${eventSkeleton.value.id}`, {
        method: "DELETE",
        signal: abortController.signal
      })

      const eventIndex = baseEvents.value.findIndex((e) => e.id === eventSkeleton.value.id)
      baseEvents.value.splice(eventIndex, 1)
    } catch (err) {
      // A request cancelled by the user is not an error; anything else goes to the form
      if (!abortController?.signal.aborted) throw err
    } finally {
      abortController = null
      isDeletingEvent.value = false
    }
  }

  function cancelLatestRequest() {
    if (abortController) {
      abortController.abort()
    }
  }

  /**
   * State for the dialog editing the calendar (its months, eras, categories…), for its GM
   */
  const isEditCalendarOpen = ref<boolean>(false)

  function toggleEditCalendar(state: boolean) {
    isEditCalendarOpen.value = state
  }

  return {
    isReadOnly,
    setReadStatus,
    setActiveCalendar,
    activeCalendar,
    months,
    leapRules,
    seasons,
    hasSeasons,
    getSeason,
    getSeasonStarts,
    eras,
    hasEras,
    spans,
    getEraYear,
    formatEraYear,
    formatYear,
    getEraYears,
    formatEraYears,
    getEraMarks,
    isShortYear,
    moons,
    hideMoons,
    setHideMoons,
    isGuestPreview,
    setGuestPreview,
    shownMoons,
    hasMoons,
    getMoonPhases,
    frame,
    sortedMonths,
    monthsPerYear,
    getMonthDays,
    getYearDays,
    isLeapYear,
    getVisibleMonths,
    weekdays,
    weekStart,
    weekLength,
    hasWeeks,
    getWeekday,
    getWeekdayName,
    viewTypeOptions,
    currentConfig,
    currentDate,
    currentRPGDate,
    currentMonthData,
    currentMonthDays,
    currentSeason,
    currentSeasonStarts,
    currentEraMarks,
    currentEraYears,
    defaultDate,
    selectedDate,
    selectDate,
    sidebarDate,
    setSidebarDate,
    fitDate,
    shiftDate,
    getShareUrl,
    params,
    incrementViewMonth,
    decrementViewMonth,
    setViewMonth,
    incrementViewYear,
    decrementViewYear,
    jumpToDate,
    jumpToDefaultDate,
    getFormattedDateTitle,
    getMonthName,
    setViewType,
    getViewTypeTitle,
    isAdvancedSearchOpen,
    revealAdvancedSearch,
    convertDateToDays,
    getDifferenceInDays,
    areDatesIdentical,
    isDateDuringEvent,
    hasEventOn,
    compareDates,
    getRelativeString,
    getDurationString,
    baseEvents,
    allEvents,
    orphanedEvents,
    categories,
    shownCategories,
    currentEvents,
    findEventOutsideView,
    nearestOccurrence,
    cancelLatestRequest,
    isCreatingEvent,
    isUpdatingEvent,
    isDeletingEvent,
    isDraggingEvent,
    operationInProgress,
    eventSkeleton,
    resetSkeleton,
    submitSkeleton,
    lastActiveEvent,
    updateEventFromSkeleton,
    deleteEventFromSkeleton,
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
})
