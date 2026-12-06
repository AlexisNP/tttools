import type { DateShift, RPGDate, RPGDateOrder } from "@@/models/Date"
import { defineStore } from "pinia"
import { computed, reactive, ref, shallowRef, type ComputedRef } from "vue"
import type { Calendar } from "@@/models/CalendarConfig"
import type { CalendarEvent, CalendarEventOccurrence } from "@@/models/CalendarEvent"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import { isPrivateEvent, type Category } from "@@/models/Category"
import type { LeapRule } from "@@/models/LeapRule"
import {
  compareEraDates,
  dayAfterEra,
  eraSpans,
  eraYear,
  sortEras,
  type Era,
  type EraSpan,
  type EraYear
} from "@@/models/Era"
import { seasonOf, sortSeasons, type Season } from "@@/models/Season"
import type { Moon } from "@@/models/Moon"
import {
  calendarFrame,
  type CalendarFrame,
  compareRPGDates,
  daysInYear,
  daysToRPGDate,
  describeDuration,
  describeRelativeDate,
  fitDateToYear,
  frameEraCalendar,
  isLeapYear as isLeapYearIn,
  isOrphanedEvent,
  isRPGDateInSpan,
  isSameRPGDate,
  monthBounds,
  monthDays,
  moonPhaseOn,
  type MoonPhase,
  rpgDateToDays,
  rpgDaysBetween,
  rpgSpanInDays,
  shiftDate as shiftDateIn,
  weekdayOf,
  yearBounds,
  eventOccurrences,
  nextOccurrence,
  OCCURRENCES_LIMIT,
  previousOccurrence,
  type EventOccurrence
} from "#shared/utils/calendar"

export type CalendarViewType = "month" | "year" | "decade" | "century"

/** A season and the day of a month it starts on, in a given year */
export interface SeasonStartDay {
  season: Season
  day: number
}

/** A moon and its phase on a given day */
export interface MoonOnDay {
  moon: Moon
  phase: MoonPhase
}

/** An era's first or last day, on a day of a month in a given year */
export interface EraMark {
  span: EraSpan
  day: number
  kind: "start" | "end"
}

/** A year as shown from a given day on: in an era's count, or plain (see `getEraYears`) */
export interface EraYearFrom extends EraYear {
  /** The first day this year count is shown on, within the period asked for */
  from: RPGDate
}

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

export const useCalendar = defineStore("calendar", () => {
  // $i18n rather than useI18n(): a store can be created outside a component setup
  const { t } = useNuxtApp().$i18n
  const user = useSupabaseUser()

  /**
   * Static calendar config
   */
  const currentConfig = ref<CalendarCurrentConfig>({
    viewType: "month"
  })
  const viewTypeOptions = new Set<CalendarViewType>(["month", "year"])

  const activeCalendar = ref<{
    id: number
    /** The public page's id, for links to share (see `getShareUrl`) */
    shortId: string | undefined
    name: string
    /** Whether guests can open it: they only see a published calendar, in a published world */
    isPublic: boolean
    today: RPGDate
    gmId: string | undefined
    worldName: string | undefined
  } | null>(null)

  const isReadOnly = ref<boolean>(true)

  function setReadStatus(gmId: string) {
    // If the user is not logged in, or the calendar is not owned by the user, it's read-only
    isReadOnly.value = !user.value || gmId !== user.value.sub
  }

  /**
   * Month list (queried from API)
   */
  const months = ref<CalendarMonth[]>([])
  /** Days some years add to months (or remove from them) */
  const leapRules = ref<LeapRule[]>([])
  /** Seasons, in the order they start in the year; empty: the calendar has no seasons */
  const seasons = ref<Season[]>([])
  /** Eras, in the order they start; empty: plain years only */
  const eras = ref<Era[]>([])
  /**
   * Moons, in the order they are shown; empty: no moons. Hidden ones only reach the GM: the
   * database keeps them from everyone else.
   */
  const moons = ref<Moon[]>([])

  /**
   * Calendars whose moons the viewer hid on this browser, by id, most recent last. A cookie
   * rather than local storage: the server renders the month view, and has to leave the moons out
   * too, or they would flash on every visit.
   */
  const hiddenMoonsCookie = useCookie<number[]>("tttools_hidden_moons", {
    default: () => [],
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax"
  })
  /** Calendars the cookie remembers, at most: it has to stay small */
  const HIDDEN_MOONS_MAX = 100
  const hiddenMoonCalendars = computed<number[]>(() =>
    Array.isArray(hiddenMoonsCookie.value) ? hiddenMoonsCookie.value : []
  )

  /** Whether the viewer hid the moons of the calendar shown (a display option) */
  const hideMoons = computed<boolean>(
    () => !!activeCalendar.value && hiddenMoonCalendars.value.includes(activeCalendar.value.id)
  )

  /** Hides the moons of the calendar shown, or shows them again, on this browser */
  function setHideMoons(hide: boolean) {
    const id = activeCalendar.value?.id
    if (!id) return
    const others = hiddenMoonCalendars.value.filter((calendarId) => calendarId !== id)
    hiddenMoonsCookie.value = hide ? [...others, id].slice(-HIDDEN_MOONS_MAX) : others
  }

  /**
   * Whether the GM sees the calendar shown as visitors do: without private events, private
   * categories and private moons (a display option). For this visit only: left on, it would
   * hide the GM's own notes the next time.
   */
  const isGuestPreview = ref<boolean>(false)

  function setGuestPreview(on: boolean) {
    isGuestPreview.value = on
  }

  /** The moons the month view draws: none when hidden, the public ones in the guest preview */
  const shownMoons = computed<Moon[]>(() => {
    if (hideMoons.value) return []
    return isGuestPreview.value ? moons.value.filter((moon) => !moon.hidden) : moons.value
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

    setDefaultDate(activeCalendar.value.today)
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

    baseEvents.value = calendarData.events
    categories.value = calendarData.categories
  }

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

  /**
   * Sorted month data using the raw months
   */
  const frame = computed<CalendarFrame>(() =>
    calendarFrame(months.value, leapRules.value, eras.value)
  )
  const sortedMonths = computed<CalendarMonth[]>(() => frame.value.months)
  /** Months in a year, blocks of extra days included (some may have no days some years) */
  const monthsPerYear = computed<number>(() => months.value.length)

  /**
   * Days in a month in `year`, leap days included (0 for a block of extra days missing that year,
   * or a month an era ending its year early removes)
   */
  function getMonthDays(month: number, year: number): number {
    return monthDays(month, year, frame.value)
  }

  /** Days in `year`, leap days included (and days an era removes left out) */
  function getYearDays(year: number): number {
    return daysInYear(year, frame.value)
  }

  /** Whether leap rules change the length of a month in `year` */
  function isLeapYear(year: number): boolean {
    return isLeapYearIn(year, frame.value)
  }

  /**
   * The months that have days in `year`, in calendar order, with their index (a date's
   * `month`) and their length that year: blocks of extra days only there in leap years are
   * left out of the others.
   */
  function getVisibleMonths(year: number): { month: CalendarMonth; index: number; days: number }[] {
    return sortedMonths.value.flatMap((month, index) => {
      const days = getMonthDays(index, year)
      return days > 0 ? [{ month, index, days }] : []
    })
  }

  const hasEras = computed<boolean>(() => eras.value.length > 0)
  /** Eras in start order, with their year counts (see `eraSpans`) */
  const spans = computed<EraSpan[]>(() => eraSpans(eras.value, frameEraCalendar(frame.value)))

  /** The year `date` is in, as shown: in its era's count, or plain outside every era */
  function getEraYear(date: RPGDate): EraYear {
    return eraYear(date, spans.value)
  }

  /** A year as shown: "210 AL" in an era, "3209" outside every era */
  function formatEraYear({ year, span }: EraYear): string {
    return span ? `${year} ${span.era.acronym}` : `${year}`
  }

  /** `date`'s year as shown: "210 AL" in an era, "3209" outside every era */
  function formatYear(date: RPGDate): string {
    return formatEraYear(getEraYear(date))
  }

  /**
   * The year counts shown from `from` to `to` (both included), in order, each with the first
   * day it is shown on: one, unless an era starts or ends in between ("3300 AL", then "1 AC")
   */
  function getEraYears(from: RPGDate, to: RPGDate): EraYearFrom[] {
    const inPeriod = (date: RPGDate) =>
      compareEraDates(from, date) < 0 && compareEraDates(date, to) <= 0
    // The days the year count may change on: eras' first days, and days after their last
    const changes = spans.value.flatMap(({ era }) => {
      const after = era.end && dayAfterEra(era.end, era.endsYear, frameEraCalendar(frame.value))
      return [era.start, ...(after ? [after] : [])].filter(inPeriod)
    })

    const years: EraYearFrom[] = []
    for (const day of [from, ...changes.sort(compareEraDates)]) {
      const shown = getEraYear(day)
      const last = years.at(-1)
      if (last && last.year === shown.year && last.span?.era === shown.span?.era) continue
      years.push({ ...shown, from: day })
    }
    return years
  }

  /**
   * The first and last days of eras in `month` of `year`, in day order. An era's first day
   * falling on a day an earlier era removes is not marked (it never comes).
   */
  function getEraMarks(month: number, year: number): EraMark[] {
    const days = getMonthDays(month, year)
    const inMonth = (date: RPGDate | undefined): date is RPGDate =>
      !!date &&
      Number(date.month) === month &&
      Number(date.year) === year &&
      Number(date.day) <= days

    return spans.value
      .flatMap((span) => [
        ...(inMonth(span.era.start)
          ? [{ span, day: Number(span.era.start.day), kind: "start" as const }]
          : []),
        ...(inMonth(span.era.end)
          ? [{ span, day: Number(span.era.end.day), kind: "end" as const }]
          : [])
      ])
      .sort((a, b) => a.day - b.day || (a.kind === "end" ? -1 : 1))
  }

  /** Whether the month view draws moons (see `shownMoons`) */
  const hasMoons = computed<boolean>(() => shownMoons.value.length > 0)

  /** Each moon drawn (see `shownMoons`) and its phase on `date`, in the order moons are shown */
  function getMoonPhases(date: RPGDate): MoonOnDay[] {
    return shownMoons.value.map((moon) => ({ moon, phase: moonPhaseOn(moon, date, frame.value) }))
  }

  const hasSeasons = computed<boolean>(() => seasons.value.length > 0)

  /** The season `date` is in (its year does not matter); none without seasons */
  function getSeason(date: Pick<RPGDate, "month" | "day">): Season | undefined {
    return seasonOf(date, seasons.value)
  }

  /**
   * The seasons starting during `month` of `year`, in order, with the day each starts on: a
   * season starting on a day the month lacks that year (29 February outside leap years)
   * starts the day after, maybe in the next month. A lone season never starts: it lasts all
   * year.
   */
  function getSeasonStarts(month: number, year: number): SeasonStartDay[] {
    const days = getMonthDays(month, year)
    if (seasons.value.length < 2 || days < 1) return []

    const firstDay = rpgDateToDays({ day: 1, month, year }, frame.value)
    let previous = getSeason(daysToRPGDate(firstDay - 1, frame.value))
    const starts: SeasonStartDay[] = []
    for (let day = 1; day <= days; day++) {
      const season = getSeason({ month, day })!
      if (season !== previous) starts.push({ season, day })
      previous = season
    }
    return starts
  }

  /**
   * Weeks: weekday names in order (the week is as long as the list) and the weekday year 0
   * starts on. No weekdays means the calendar has no weeks.
   */
  const weekdays = ref<string[]>([])
  const weekStart = ref<number>(0)
  const weekLength = computed<number>(() => weekdays.value.length)
  const hasWeeks = computed<boolean>(() => weekLength.value > 0)

  // Default date settings (current day in the world)
  // The base setting is the first day / month of year 0
  const defaultDay = ref<number>(1)
  const defaultMonth = ref<number>(0)
  const defaultYear = ref<number>(0)

  // Object representation
  const defaultDate = computed<RPGDate>(() => {
    return {
      day: defaultDay.value,
      month: defaultMonth.value,
      year: defaultYear.value
    }
  })

  function setDefaultDate(date: RPGDate): void {
    defaultDay.value = date.day
    defaultMonth.value = date.month
    defaultYear.value = date.year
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
  // Gets the label from currentMonth index
  const currentMonthName = computed<string>(() => getMonthName(currentMonth.value))
  /** The season the viewed month starts in; none without seasons */
  const currentSeason = computed<Season | undefined>(() =>
    getSeason({ month: currentMonth.value, day: 1 })
  )
  /** The seasons starting during the viewed month, with their start day (see `getSeasonStarts`) */
  const currentSeasonStarts = computed<SeasonStartDay[]>(() =>
    getSeasonStarts(currentMonth.value, currentYear.value)
  )
  /** Whether an era ends `year` early, removing the days after its end */
  function isShortYear(year: number): boolean {
    return frame.value.cuts.has(Number(year))
  }

  /** Eras starting or ending during the viewed month (see `getEraMarks`) */
  const currentEraMarks = computed<EraMark[]>(() =>
    getEraMarks(currentMonth.value, currentYear.value)
  )

  const currentYear = computed<number>(() => {
    return Number(params.year)
  })

  /**
   * Years as shown from `from` to `to`: "Farene 210 AL", or with an era starting in between
   * "210 AL · 1 AN" (see `getEraYears`)
   */
  function formatEraYears(from: RPGDate, to: RPGDate): string {
    return getEraYears(from, to).map(formatEraYear).join(" · ")
  }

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

  // Create base config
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
   * Check whether the current viewType is active
   */
  const isCurrentScreenActive = computed<boolean>(() => {
    switch (currentConfig.value.viewType) {
      case "month":
        return (
          defaultDate.value.month === currentDate.currentMonth.value &&
          defaultDate.value.year === currentDate.currentYear.value
        )

      case "year":
      case "decade":
      case "century":
        return defaultDate.value.year === currentDate.currentYear.value

      default:
        return false
    }
  })

  /**
   * Moves the view by `step` months (1 or -1), across years, over the months that have days:
   * blocks of extra days only there in leap years are passed over in the others.
   */
  function stepViewMonth(step: 1 | -1): void {
    let month = Number(params.month)
    let year = Number(params.year)

    // Every month may be empty in broken data: give up after going round twice
    for (let tries = 0; tries < 2 * monthsPerYear.value; tries++) {
      month += step
      if (month >= monthsPerYear.value) {
        month = 0
        year++
      } else if (month < 0) {
        month = monthsPerYear.value - 1
        year--
      }
      if (getMonthDays(month, year) > 0) break
    }

    setView({ month, year })
  }

  /**
   * Moves the current date forward one month
   */
  function incrementViewMonth(): void {
    stepViewMonth(1)
  }

  /**
   * Moves the current date backward one month
   */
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

  /**
   * Moves the current view forward one year
   */
  function incrementViewYear(inc: number = 1): void {
    setView({ year: Number(params.year) + inc })
    keepViewMonthInYear()
  }

  /**
   * Moves the current view backward one year
   */
  function decrementViewYear(inc: number = 1): void {
    setView({ year: Number(params.year) - inc })
    keepViewMonthInYear()
  }

  /**
   * Get the formatted month name given its index
   *
   * @param monthNumber Index of the month
   * @returns Formatted month name
   */
  function getMonthName(monthNumber: number): string {
    const index = Number(monthNumber)
    if (sortedMonths.value[index]) {
      return sortedMonths.value[index].name
    }

    return ""
  }

  /** Index of the weekday `date` falls on, or null when the calendar has no weeks */
  function getWeekday(date: RPGDate): number | null {
    if (!hasWeeks.value) return null
    return weekdayOf(date, frame.value, weekLength.value, weekStart.value)
  }

  /** Name of the weekday `date` falls on, or "" when the calendar has no weeks */
  function getWeekdayName(date: RPGDate): string {
    const weekday = getWeekday(date)
    return weekday === null ? "" : (weekdays.value[weekday] ?? "")
  }

  /**
   * State for advanced search modal
   */
  const isAdvancedSearchOpen = ref<boolean>(false)

  function revealAdvancedSearch() {
    isAdvancedSearchOpen.value = true
  }

  /**
   * Switches the active viewType
   *
   * @param viewType Target viewType
   */
  function setViewType(viewType: CalendarViewType): void {
    currentConfig.value.viewType = viewType
  }

  /**
   * FORMATTING
   */
  /**
   * Gets the formatted viewType title
   *
   * @param viewType Target viewType
   * @returns Formatted mode title
   */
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
   * From a RPGDate, returns the legible date title: "Farene 3209", or with the day number
   * "23 Farene 3209", preceded by its weekday when the calendar has weeks ("Mardi 23 Farene
   * 3209"). In an era, the year is the era's, with its acronym ("23 Farene 210 AL"). Every full
   * date on screen goes through here, so they all read the same.
   *
   * @param date Date target
   * @param showNumber Should the date show the day number (and weekday)
   * @returns Formatted date name
   */
  function getFormattedDateTitle(date: RPGDate, showNumber?: boolean): string {
    const year = formatYear(date)
    if (showNumber) {
      const dayAndMonth = `${date.day} ${getMonthName(date.month)} ${year}`
      const weekday = getWeekdayName(date)
      return weekday ? `${weekday} ${dayAndMonth}` : dayAndMonth
    }

    return `${getMonthName(date.month)} ${year}`
  }

  /**
   * DATE JUMPS & SELECTION
   */
  /**
   * Jumps the calendar to the given date
   *
   * @param date Target date
   */
  function jumpToDate(date: RPGDate): void {
    setView(date)
    selectDate(date)
  }

  /**
   * Jump the calendar to the default date
   */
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
   * `date` as whole numbers, or the nearest date that exists in its year: a leap day outside leap
   * years, a block of extra days missing that year and days an era removes are fitted. A month
   * the calendar no longer has gives its last month.
   */
  function fitDate(date: RPGDate): RPGDate {
    return fitDateToYear(
      { day: Number(date.day), month: Number(date.month), year: Number(date.year) },
      frame.value
    )
  }

  /**
   * The date `shift` units after `date` (before it when negative), in the calendar's frame and
   * weeks (see `shiftDate` in shared/utils/calendar)
   */
  function shiftDate(date: RPGDate, shift: DateShift): RPGDate {
    return shiftDateIn(date, shift, frame.value, weekLength.value)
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

  /**
   * DATE OPERATIONS
   *
   * Used to convert dates, sort them and compare them
   */
  /**
   * Converts a RPGDate to its equivalent in days (see shared/utils/calendar)
   */
  function convertDateToDays(dateToConvert: RPGDate): number {
    return rpgDateToDays(dateToConvert, frame.value)
  }

  /**
   * Days from baseDate to relativeDate: positive in the future, negative in the past
   */
  function getDifferenceInDays(baseDate: RPGDate, relativeDate: RPGDate): number {
    return rpgDaysBetween(baseDate, relativeDate, frame.value)
  }

  /**
   * Check whether two dates are identical
   */
  function areDatesIdentical(
    date1: RPGDate | null | undefined,
    date2: RPGDate | null | undefined
  ): boolean {
    return isSameRPGDate(date1, date2, frame.value)
  }

  /**
   * Compare dates (used for array sorting)
   */
  function compareDates(a: RPGDate, b: RPGDate, order: RPGDateOrder = "desc"): number {
    return compareRPGDates(a, b, order)
  }

  /**
   * How far relativeDate is from baseDate, translated ("Tomorrow", "In 3 days", "2 years ago"…)
   */
  function getRelativeString(
    baseDate: RPGDate,
    relativeDate: RPGDate,
    formatting: "compact" | "complex" = "complex"
  ): string {
    const label = describeRelativeDate(baseDate, relativeDate, frame.value, formatting)

    return t(`entity.calendar.date.${label.key}`, label.params ?? {})
  }

  /**
   * How long an event lasts, both ends included, translated ("2 days", "1 year and 3 months")
   */
  function getDurationString(startDate: RPGDate, endDate: RPGDate): string {
    const label = describeDuration(startDate, endDate, frame.value)
    const unit = (key: "days" | "months" | "years", count: number) =>
      t(`entity.calendar.date.duration.${key}`, { count }, count)

    switch (label.key) {
      case "days":
        return unit("days", label.days)
      case "months":
        return unit("months", label.months)
      case "years":
        return unit("years", label.years)
      case "yearsAndMonths":
        return t("entity.calendar.date.duration.yearsAndMonths", {
          years: unit("years", label.years),
          months: unit("months", label.months)
        })
    }
  }

  const baseEvents = ref<CalendarEvent[]>([])
  const categories = ref<Category[]>([])

  /** The categories viewers see: private ones left out in the guest preview */
  const shownCategories = computed<Category[]>(() =>
    isGuestPreview.value
      ? categories.value.filter((category) => !category.hidden)
      : categories.value
  )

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

  // Occurrences of the events in the current view: an event belongs to a view when any of its
  // days falls in the viewed period. A repeated event appears once per occurrence in the month
  // and year views; the decade and century views do not draw events, so there it appears once
  // (its first occurrence in the period) instead of up to a century of daily occurrences.
  // A computed rather than a watched ref: during the server render a watcher only runs once,
  // before the calendar data is set, so the server would render (and the payload would carry)
  // no events. It still follows .push/.splice on the events and changes to their dates, since
  // it reads them all.
  const currentEvents = computed<CalendarEventOccurrence[]>(() => computeCurrentEvents())

  /** The year counts the current view shows, in order (see `getEraYears`) */
  const currentEraYears = computed<EraYearFrom[]>(() => getEraYears(...viewBounds.value))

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
   * From a base event, gets the next or previous one in the timeline
   *
   * @param event The event at a given position in the data
   * @param position Whether we should get the next or previous event
   * @returns The next event in chronological order
   */
  function getRelativeEventFromEvent(
    event: CalendarEvent,
    position: "next" | "prev" = "next",
    initialIsEnd: boolean = false
  ): { event: CalendarEvent; targetDate: RPGDate } {
    let dateToParse: RPGDate // Day value of the date that the user interacted with

    if (initialIsEnd && event.endDate) {
      dateToParse = event.endDate
    } else {
      dateToParse = event.startDate
    }

    return getRelativeEventFromDate(dateToParse, position)
  }

  /**
   * From a date, gets the next or previous event in the timeline
   *
   * @param date The starting date from which to get the next event
   * @param position Whether we should get the next or previous event
   * @returns The next event in chronological order
   */
  function getRelativeEventFromDate(
    date: RPGDate,
    position: "next" | "prev" = "next"
  ): { event: CalendarEvent; targetDate: RPGDate } {
    const pivot = convertDateToDays(date)
    let closest: { event: CalendarEventOccurrence; targetDate: RPGDate; distance: number } | null =
      null

    // For each event, only its occurrence nearest to the date (in that direction) can be closest:
    // occurrences of one event never overlap
    for (const event of allEvents.value) {
      const occurrence =
        position === "next"
          ? nextOccurrence(event, daysToRPGDate(pivot + 1, frame.value), frame.value)
          : previousOccurrence(event, daysToRPGDate(pivot - 1, frame.value), frame.value)
      if (!occurrence) continue

      for (const targetDate of [occurrence.startDate, occurrence.endDate]) {
        if (!targetDate) continue
        const distance = convertDateToDays(targetDate) - pivot
        if (position === "next" ? distance <= 0 : distance >= 0) continue
        if (closest && Math.abs(distance) >= Math.abs(closest.distance)) continue

        closest = { event: asOccurrence(event, occurrence), targetDate, distance }
      }
    }

    if (!closest) {
      throw new Error(
        "Aucun évènement suivant ou précédent trouvé ; Peut-être l'évènement se situe au début ou à la fin du calendrier ?"
      )
    }

    return { event: closest.event, targetDate: closest.targetDate }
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
    defaultDate: defaultDate,
    selectedDate: selectedDate,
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
    isCurrentScreenActive,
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
    getRelativeEventFromDate,
    nearestOccurrence,
    getRelativeEventFromEvent,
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
