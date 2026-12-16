import type { DateShift, RPGDate, RPGDateOrder } from "@@/models/Date"
import {
  compareRPGDates,
  describeDuration,
  describeRelativeDate,
  fitDateToYear,
  isSameRPGDate,
  rpgDateToDays,
  rpgDaysBetween,
  shiftDate as shiftDateIn
} from "#shared/utils/calendar"
import type { CalendarEras } from "./eras"
import type { CalendarStructure } from "./structure"

/** Date maths in the calendar's frame, and dates as they are written on screen */
export function useCalendarDates({
  frame,
  weekLength,
  getMonthName,
  getWeekdayName,
  formatYear
}: Pick<CalendarStructure, "frame" | "weekLength" | "getMonthName" | "getWeekdayName"> &
  Pick<CalendarEras, "formatYear">) {
  // $i18n rather than useI18n(): a store can be created outside a component setup
  const { t } = useNuxtApp().$i18n

  /**
   * From a RPGDate, returns the legible date title: "Farene 3209", or with the day number
   * "23 Farene 3209", preceded by its weekday when the calendar has weeks ("Mardi 23 Farene
   * 3209"). In an era, the year is the era's, with its acronym ("23 Farene 210 AL"). Every full
   * date on screen goes through here, so they all read the same.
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
   * A date written without its weekday ("21 Secundo 5", "21 Secundo 210 AL"), for dates that may
   * not exist (an orphaned event's): those have no weekday. A date in a deleted month (month -1)
   * is written with that month's name, `monthName`, or "?" without one.
   */
  function formatBareDate(date: RPGDate, monthName?: string | null): string {
    const month = getMonthName(date.month) || monthName || "?"
    return `${date.day} ${month} ${formatYear(date)}`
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

  /** The day number of `date` (see `rpgDateToDays`) */
  function convertDateToDays(dateToConvert: RPGDate): number {
    return rpgDateToDays(dateToConvert, frame.value)
  }

  /** Days from baseDate to relativeDate: positive in the future, negative in the past */
  function getDifferenceInDays(baseDate: RPGDate, relativeDate: RPGDate): number {
    return rpgDaysBetween(baseDate, relativeDate, frame.value)
  }

  function areDatesIdentical(
    date1: RPGDate | null | undefined,
    date2: RPGDate | null | undefined
  ): boolean {
    return isSameRPGDate(date1, date2, frame.value)
  }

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

  return {
    getFormattedDateTitle,
    formatBareDate,
    fitDate,
    shiftDate,
    convertDateToDays,
    getDifferenceInDays,
    areDatesIdentical,
    compareDates,
    getRelativeString,
    getDurationString
  }
}

export type CalendarDates = ReturnType<typeof useCalendarDates>
