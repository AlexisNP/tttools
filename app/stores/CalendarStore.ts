import { defineStore } from "pinia"
import { useCalendarStructure } from "./calendar/structure"
import { useCalendarEras } from "./calendar/eras"
import { useCalendarSeasons } from "./calendar/seasons"
import { useCalendarDisplay } from "./calendar/display"
import { useCalendarDates } from "./calendar/dates"
import { useCalendarView } from "./calendar/view"
import { useCalendarEvents } from "./calendar/events"
import { useCalendarEventEditing } from "./calendar/eventEditing"
import { useCalendarDialogs } from "./calendar/dialogs"
import type { Calendar } from "@@/models/CalendarConfig"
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
  const {
    lastActiveEvent,
    isCreatingEvent,
    isUpdatingEvent,
    isDeletingEvent,
    isDraggingEvent,
    operationInProgress,
    eventSkeleton,
    resetSkeleton,
    submitSkeleton,
    updateEventFromSkeleton,
    deleteEventFromSkeleton,
    cancelLatestRequest
  } = useCalendarEventEditing({ activeCalendar, defaultDate, baseEvents })
  const {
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
  } = useCalendarDialogs({ currentMonth, currentYear, currentConfig })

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
