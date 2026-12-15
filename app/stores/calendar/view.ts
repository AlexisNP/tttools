import type { RPGDate } from "@@/models/Date"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { Season } from "@@/models/Season"
import { fitDateToYear, monthBounds, stepMonth, yearBounds } from "#shared/utils/calendar"
import type { CalendarDates } from "./dates"
import type { CalendarEras, EraMark, EraYearFrom } from "./eras"
import type { CalendarSeasons, SeasonStartDay } from "./seasons"
import type { CalendarStructure } from "./structure"

export type CalendarViewType = "month" | "year" | "decade" | "century"

type CalendarCurrentConfig = {
  viewType: CalendarViewType
}

type CalendarCurrentDate = {
  currentDay: ComputedRef<number>
  currentMonth: ComputedRef<number>
  currentMonthName: ComputedRef<string>
  currentYear: ComputedRef<number>
  currentDateTitle: ComputedRef<string>
}

/**
 * What the calendar shows: the view type, the viewed date (kept in the URL), the selected day
 * and the sidebar's date
 */
export function useCalendarView({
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
}: Pick<
  CalendarStructure,
  | "activeCalendar"
  | "defaultDate"
  | "frame"
  | "sortedMonths"
  | "monthsPerYear"
  | "getMonthDays"
  | "getMonthName"
> &
  Pick<CalendarEras, "formatYear" | "getEraYears" | "formatEraYears" | "getEraMarks"> &
  Pick<CalendarSeasons, "getSeason" | "getSeasonStarts"> &
  Pick<CalendarDates, "fitDate">) {
  // $i18n rather than useI18n(): a store can be created outside a component setup
  const { t } = useNuxtApp().$i18n

  const currentConfig = ref<CalendarCurrentConfig>({
    viewType: "month"
  })
  const viewTypeOptions = new Set<CalendarViewType>(["month", "year"])

  /**
   * The viewed date, as the URL's `?day=&month=&year=` keep it: a link or a reload opens the
   * calendar where it was viewed. Read from the URL as a calendar is set (see `urlViewDate`),
   * written back to it as the view moves (see `setView`).
   */
  const params = reactive<{ day?: string; month?: string; year?: string }>({})

  /** The URL of the request, on the server, where there is no address bar to read */
  const requestUrl = import.meta.server ? useRequestURL() : undefined

  /**
   * The viewed date the URL gives, if it gives a valid one: whole numbers, a month of the
   * calendar's, a day from 1 (the first day of the month when missing). Read again each time,
   * so that it follows the address bar however it changed.
   */
  function urlViewDate(): RPGDate | undefined {
    const query = requestUrl?.searchParams ?? new URLSearchParams(window.location.search)
    const read = (key: string) => {
      const value = query.get(key)?.trim()
      return value ? Number(value) : Number.NaN
    }
    const month = read("month")
    const year = read("year")
    const day = query.has("day") ? read("day") : 1
    if (![day, month, year].every(Number.isSafeInteger)) return undefined
    if (day < 1 || month < 0 || month >= monthsPerYear.value) return undefined
    return { day, month, year }
  }

  /**
   * The date the URL gives, if it names a day (`urlViewDate` takes day 1 when it does not): a day
   * missing that year gives the nearest one that exists
   */
  function urlSelectedDate(): RPGDate | undefined {
    const query = requestUrl?.searchParams ?? new URLSearchParams(window.location.search)
    const date = query.has("day") ? urlViewDate() : undefined
    return date ? fitDate(date) : undefined
  }

  /**
   * Moves the view, and keeps it in the URL. The page's history entry is replaced, not added:
   * going back leaves the calendar rather than retracing every month viewed.
   */
  function setView(date: Partial<Record<keyof RPGDate, number>>): void {
    for (const key of ["day", "month", "year"] as const) {
      const value = date[key]
      if (value !== undefined) params[key] = value.toString()
    }
    if (import.meta.server) return

    const url = new URL(window.location.href)
    for (const key of ["day", "month", "year"] as const) {
      const value = params[key]
      if (value !== undefined) url.searchParams.set(key, value)
    }
    // Vue Router keeps its own state in the entry: kept as it is
    window.history.replaceState(window.history.state, "", url)
  }

  const currentDay = computed<number>(() => {
    return Number(params.day)
  })

  const currentMonth = computed<number>(() => {
    return Number(params.month)
  })
  const currentMonthData = computed<CalendarMonth>(() => {
    return sortedMonths.value[currentMonth.value]!
  })
  /** Days in the viewed month, in the viewed year */
  const currentMonthDays = computed<number>(() =>
    getMonthDays(currentMonth.value, currentYear.value)
  )
  const currentMonthName = computed<string>(() => getMonthName(currentMonth.value))
  /** The season the viewed month starts in; none without seasons */
  const currentSeason = computed<Season | undefined>(() =>
    getSeason({ month: currentMonth.value, day: 1 })
  )
  /** The seasons starting during the viewed month, with their start day (see `getSeasonStarts`) */
  const currentSeasonStarts = computed<SeasonStartDay[]>(() =>
    getSeasonStarts(currentMonth.value, currentYear.value)
  )
  /** Eras starting or ending during the viewed month (see `getEraMarks`) */
  const currentEraMarks = computed<EraMark[]>(() =>
    getEraMarks(currentMonth.value, currentYear.value)
  )

  const currentYear = computed<number>(() => {
    return Number(params.year)
  })

  const currentDateTitle = computed<string>(() => {
    const year = currentYear.value
    switch (currentConfig.value.viewType) {
      case "month": {
        // Every year count the month shows (an era may start during it)
        const [first, last] = monthBounds(currentMonth.value, year, frame.value)
        return `${getMonthName(currentMonth.value)} ${formatEraYears(first, last)}`
      }

      case "year":
        return t("entity.calendar.years.viewTitle", {
          year: formatEraYears(...yearBounds(year, frame.value))
        })

      case "decade":
        return t("entity.calendar.decades.viewTitle", {
          from: formatYear(yearBounds(year, frame.value)[0]),
          to: formatYear(yearBounds(year + 10, frame.value)[0])
        })

      case "century":
        return t("entity.calendar.centuries.viewTitle", {
          from: formatYear(yearBounds(year, frame.value)[0]),
          to: formatYear(yearBounds(year + 100, frame.value)[0])
        })

      default:
        return t("entity.calendar.date.unknown")
    }
  })

  const currentDate: CalendarCurrentDate = {
    currentDay,
    currentMonth,
    currentMonthName,
    currentYear,
    currentDateTitle
  }

  const currentRPGDate = computed<RPGDate>(() => {
    return {
      day: currentDay.value,
      month: currentMonth.value,
      year: currentYear.value
    }
  })

  const selectedDate = ref<RPGDate>({ ...defaultDate.value })

  /**
   * Moves the view by `step` months (1 or -1), across years, over the months that have days:
   * blocks of extra days only there in leap years are passed over in the others.
   */
  function stepViewMonth(step: 1 | -1): void {
    const { month, year } = stepMonth(
      { day: 1, month: Number(params.month), year: Number(params.year) },
      step,
      frame.value
    )
    setView({ month, year })
  }

  function incrementViewMonth(): void {
    stepViewMonth(1)
  }

  function decrementViewMonth(): void {
    stepViewMonth(-1)
  }

  /**
   * After the viewed year changes: a viewed block of extra days missing that year gives way to
   * the next month with days that year, else the previous one
   */
  function keepViewMonthInYear(): void {
    const month = Number(params.month)
    const year = Number(params.year)
    if (getMonthDays(month, year) > 0) return

    setView({ month: fitDateToYear({ day: 1, month, year }, frame.value).month })
  }

  /**
   * Moves the current view to a particular month, if it has days in the viewed year
   */
  function setViewMonth(target: number): void {
    // If the target is outside the month bounds, or missing this year
    if (target < 0 || target >= monthsPerYear.value) {
      return
    }
    if (getMonthDays(target, Number(params.year)) === 0) {
      return
    }

    setView({ month: target })
  }

  function incrementViewYear(inc: number = 1): void {
    setView({ year: Number(params.year) + inc })
    keepViewMonthInYear()
  }

  function decrementViewYear(inc: number = 1): void {
    setView({ year: Number(params.year) - inc })
    keepViewMonthInYear()
  }

  function setViewType(viewType: CalendarViewType): void {
    currentConfig.value.viewType = viewType
  }

  function getViewTypeTitle(viewType: CalendarViewType): string {
    switch (viewType) {
      case "year":
        return t("entity.calendar.years.displayMode")

      case "decade":
        return t("entity.calendar.decades.displayMode")

      case "century":
        return t("entity.calendar.centuries.displayMode")

      case "month":
      default:
        return t("entity.calendar.months.displayMode")
    }
  }

  /**
   * Jumps the calendar to the given date, and selects it: the sidebar takes it too, unless asked
   * to keep its date (the relative math's result, worked out from the sidebar's date)
   */
  function jumpToDate(date: RPGDate, { keepSidebarDate = false } = {}): void {
    setView(date)
    if (keepSidebarDate) selectedDate.value = date
    else selectDate(date)
  }

  function jumpToDefaultDate(): void {
    jumpToDate(defaultDate.value)
  }

  /**
   * Selects a day, as a click on it does: the sidebar takes it too, to work from it
   */
  function selectDate(date: RPGDate): void {
    selectedDate.value = date
    setSidebarDate(date)
  }

  /**
   * The sidebar's date: where its navigation and relative math start from. It follows the
   * selected day, but changing it does not select anything: only a jump does (see `jumpToDate`).
   */
  const sidebarDate = ref<RPGDate>({ ...defaultDate.value })

  /** Sets the sidebar's date, or the nearest that exists (see `fitDate`) */
  function setSidebarDate(date: RPGDate): void {
    sidebarDate.value = fitDate(date)
  }

  /**
   * The link to the calendar's public page, opened on `date` (selected, and in the sidebar).
   * Owners get it too, rather than their own page's: it is the one guests can open. Undefined
   * while no calendar is loaded.
   */
  function getShareUrl(date: RPGDate): string | undefined {
    const shortId = activeCalendar.value?.shortId
    if (!shortId) return undefined

    const origin = requestUrl?.origin ?? window.location.origin
    const url = new URL(`/calendars/${encodeURIComponent(shortId)}`, origin)
    url.searchParams.set("day", String(date.day))
    url.searchParams.set("month", String(date.month))
    url.searchParams.set("year", String(date.year))
    return url.toString()
  }

  // First and last day of the current view
  const viewBounds = computed<[RPGDate, RPGDate]>(() => {
    const { month, year } = currentRPGDate.value

    switch (currentConfig.value.viewType) {
      case "month":
        return monthBounds(month, year, frame.value)
      case "decade":
        return yearBounds(year, frame.value, year + 10)
      case "century":
        return yearBounds(year, frame.value, year + 100)
      case "year":
      default:
        return yearBounds(year, frame.value)
    }
  })

  /** The year counts the current view shows, in order (see `getEraYears`) */
  const currentEraYears = computed<EraYearFrom[]>(() => getEraYears(...viewBounds.value))

  /**
   * Places the view and the selection on a calendar just set: where the URL says, else today.
   * The same calendar set again keeps its dates.
   */
  function placeView(isAnotherCalendar: boolean): void {
    // The date the URL gives, once the months are known to check it against, else today. The URL
    // is left as it is: it only changes when the view moves
    const view = urlViewDate() ?? defaultDate.value
    params.day = view.day.toString()
    params.month = view.month.toString()
    params.year = view.year.toString()
    // A link may point to a block of extra days that year does not have, or to days an era removes
    keepViewMonthInYear()

    // A link to a day (Copy URL in the sidebar) opens with that day selected and in the sidebar;
    // without one, on today. The same calendar set again (after an edit, or in the browser after
    // the server rendered it) keeps both dates, in its frame as it now is: a month may have lost
    // days, or gone.
    if (isAnotherCalendar) {
      const linkedDay = urlSelectedDate()
      selectedDate.value = linkedDay ?? { ...defaultDate.value }
      sidebarDate.value = linkedDay ?? { ...defaultDate.value }
    } else {
      selectedDate.value = fitDate(selectedDate.value)
      sidebarDate.value = fitDate(sidebarDate.value)
    }
  }

  return {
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
  }
}

export type CalendarView = ReturnType<typeof useCalendarView>
