import type { RPGDate } from "@@/models/Date"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { Category } from "@@/models/Category"
import type { Moderation } from "@@/models/Moderation"
import type { Era } from "@@/models/Era"
import type { LeapRule } from "@@/models/LeapRule"
import type { Moon } from "@@/models/Moon"
import type { Season } from "@@/models/Season"
import {
  calendarFrame,
  daysInYear,
  isLeapYear as isLeapYearIn,
  monthDays,
  weekdayOf,
  type CalendarFrame
} from "#shared/utils/calendar"

/** The calendar shown, as `setActiveCalendar` sets it */
export interface ActiveCalendar {
  id: number
  /** The public page's id, for links to share (see `getShareUrl`) */
  shortId: string | undefined
  name: string
  /** Whether guests can open it: they only see a published calendar, in a published world */
  isPublic: boolean
  listOnExplore: boolean
  today: RPGDate
  gmId: string | undefined
  authorName: string | null | undefined
  worldId: number | undefined
  worldName: string | undefined
  hasCharacters: boolean
  moderation: Moderation | null
  worldModeration: Moderation | null
  datesOnly: boolean
}

/** The calendar's data and the shape of its years: months, leap rules, eras' cuts, weeks */
export function useCalendarStructure() {
  const user = useSupabaseUser()

  const activeCalendar = ref<ActiveCalendar | null>(null)

  const isReadOnly = ref<boolean>(true)

  function setReadStatus(gmId: string) {
    // If the user is not logged in, or the calendar is not owned by the user, it's read-only
    isReadOnly.value = !user.value || gmId !== user.value.sub
  }

  const months = shallowRef<CalendarMonth[]>([])
  /** Days some years add to months (or remove from them) */
  const leapRules = shallowRef<LeapRule[]>([])
  /** Seasons, in the order they start in the year; empty: the calendar has no seasons */
  const seasons = shallowRef<Season[]>([])
  /** Eras, in the order they start; empty: plain years only */
  const eras = shallowRef<Era[]>([])
  /**
   * Moons, in the order they are shown; empty: no moons. Hidden ones only reach the GM: the
   * database keeps them from everyone else.
   */
  const moons = shallowRef<Moon[]>([])
  const categories = ref<Category[]>([])

  /**
   * Weeks: weekday names in order (the week is as long as the list) and the weekday year 0
   * starts on. No weekdays means the calendar has no weeks.
   */
  const weekdays = shallowRef<string[]>([])
  const weekStart = ref<number>(0)
  const weekLength = computed<number>(() => weekdays.value.length)
  const hasWeeks = computed<boolean>(() => weekLength.value > 0)

  /**
   * Today in the calendar's world; the first day of year 0 while no calendar is set. A copy,
   * so that a form editing it leaves the calendar's untouched.
   */
  const defaultDate = computed<RPGDate>(() => {
    const today = activeCalendar.value?.today
    return today
      ? { day: today.day, month: today.month, year: today.year }
      : { day: 1, month: 0, year: 0 }
  })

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

  /** Name of the month at `monthNumber` in calendar order, or "" when there is none */
  function getMonthName(monthNumber: number): string {
    return sortedMonths.value[Number(monthNumber)]?.name ?? ""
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

  return {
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
  }
}

export type CalendarStructure = ReturnType<typeof useCalendarStructure>
