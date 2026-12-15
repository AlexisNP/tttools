import type { RPGDate } from "@@/models/Date"
import { defineStore } from "pinia"
import { useCalendarStructure } from "./calendar/structure"
import { useCalendarEras } from "./calendar/eras"
import { useCalendarSeasons } from "./calendar/seasons"
import { useCalendarDisplay } from "./calendar/display"
import { useCalendarDates } from "./calendar/dates"
import { useCalendarView } from "./calendar/view"
import { computed, ref, shallowRef } from "vue"
import type { Calendar } from "@@/models/CalendarConfig"
import type { CalendarEvent, CalendarEventOccurrence } from "@@/models/CalendarEvent"
import { isPrivateEvent, type Category } from "@@/models/Category"
import { sortEras } from "@@/models/Era"
import { sortSeasons } from "@@/models/Season"
import {
  isOrphanedEvent,
  isRPGDateInSpan,
  nearestOccurrenceOutside,
  rpgSpanInDays,
  eventOccurrences,
  nextOccurrence,
  OCCURRENCES_LIMIT,
  previousOccurrence,
  type EventOccurrence
} from "#shared/utils/calendar"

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

  const baseEvents = ref<CalendarEvent[]>([])

  /**
   * Events whose dates no longer exist in the calendar (see `isOrphanedEvent`): kept, but not
   * shown, as their dates would land on other days
   */
  const orphanedEvents = computed<CalendarEvent[]>(() =>
    baseEvents.value.filter((event) => isOrphanedEvent(event, frame.value))
  )

  // Order base events by dates, orphaned ones left out, and private ones in the guest preview
  const allEvents = computed<CalendarEvent[]>(() =>
    baseEvents.value
      .filter((event) => !isOrphanedEvent(event, frame.value))
      .filter((event) => !isGuestPreview.value || !isPrivateEvent(event))
      .sort((a, b) => compareDates(a.startDate, b.startDate, "desc"))
  )

  // Occurrences of the events in the current view: an event belongs to a view when any of its
  // days falls in the viewed period. A repeated event appears once per occurrence in the month
  // and year views; the decade and century views do not draw events, so there it appears once
  // (its first occurrence in the period) instead of up to a century of daily occurrences.
  // A computed rather than a watched ref: during the server render a watcher only runs once,
  // before the calendar data is set, so the server would render (and the payload would carry)
  // no events. It still follows .push/.splice on the events and changes to their dates, since
  // it reads them all.
  const currentEvents = computed<CalendarEventOccurrence[]>(() => computeCurrentEvents())

  // Days (as day numbers, see rpgDateToDays) of the current view with at least one event
  // happening, for views marking days rather than drawing events (one lookup per day instead of
  // a pass over every occurrence). Only worked out when a view reads it.
  const daysWithEvents = computed<Set<number>>(() => {
    const [from, to] = viewBounds.value.map((date) => convertDateToDays(date)) as [number, number]
    const days = new Set<number>()

    for (const event of currentEvents.value) {
      const [first, last] = rpgSpanInDays(event.startDate, event.endDate, frame.value)
      for (let day = Math.max(first, from); day <= Math.min(last, to); day++) days.add(day)
    }
    return days
  })

  /** Whether at least one event is happening on that date (within the current view) */
  function hasEventOn(date: RPGDate): boolean {
    return daysWithEvents.value.has(convertDateToDays(date))
  }

  /**
   * Whether the event is happening on that date (from its start to its end, both included)
   */
  function isDateDuringEvent(event: CalendarEvent, date: RPGDate): boolean {
    return isRPGDateInSpan(date, event.startDate, event.endDate, frame.value)
  }

  /** An event drawn as one of its occurrences */
  function asOccurrence(
    event: CalendarEvent,
    occurrence: EventOccurrence
  ): CalendarEventOccurrence {
    return {
      ...event,
      startDate: occurrence.startDate,
      endDate: occurrence.endDate,
      occurrence: occurrence.index,
      series: event
    }
  }

  /**
   * The occurrence to show for an event outside the calendar grid (search results): its next
   * one from today (or the one going on), else its last one when the series is over
   */
  function nearestOccurrence(event: CalendarEvent): CalendarEventOccurrence {
    const occurrence = nextOccurrence(event, defaultDate.value, frame.value) ??
      previousOccurrence(event, defaultDate.value, frame.value) ?? {
        index: 0,
        startDate: event.startDate,
        endDate: event.endDate
      }
    return asOccurrence(event, occurrence)
  }

  /** Occurrences of every event overlapping the current view, in chronological order */
  function computeCurrentEvents(): CalendarEventOccurrence[] {
    const [from, to] = viewBounds.value
    const { viewType } = currentConfig.value
    const limit = viewType === "decade" || viewType === "century" ? 1 : OCCURRENCES_LIMIT

    return allEvents.value
      .flatMap((event) =>
        eventOccurrences(event, from, to, frame.value, limit).map((occurrence) =>
          asOccurrence(event, occurrence)
        )
      )
      .sort((a, b) => compareDates(a.startDate, b.startDate, "desc"))
  }

  /**
   * The event to jump to from the current view, in `direction`: the first occurrence starting
   * after the view, or the last one ending before it (see `nearestOccurrenceOutside`), with the
   * date to jump to: its start going forward, its end (else its start) going back, so that the
   * new view shows it. Null when there is none.
   */
  function findEventOutsideView(
    direction: "next" | "prev"
  ): { event: CalendarEventOccurrence; targetDate: RPGDate } | null {
    const [from, to] = viewBounds.value
    const found = nearestOccurrenceOutside(allEvents.value, from, to, direction, frame.value)
    if (!found) return null

    const event = asOccurrence(found.event, found.occurrence)
    const targetDate = direction === "next" ? event.startDate : (event.endDate ?? event.startDate)
    return { event, targetDate }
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
   * Updates all events categories
   * This is used when the user updates a category and we want to update all events in the client
   * @param categories The new categories
   * @returns void
   */
  function updateAllEventsCategories(categories: Category[]) {
    baseEvents.value.forEach((event) => {
      const category = categories.find((c) => c.id === event.category?.id)

      if (category && event.category?.id) {
        event.category = category
      }
    })
  }

  watch(categories, (n) => {
    updateAllEventsCategories(n)
  })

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
