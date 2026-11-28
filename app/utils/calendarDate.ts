import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate, RPGDateOrder } from "@@/models/Date"

/**
 * Pure date arithmetic for RPG calendars.
 *
 * A date's `month` is the month's index in the calendar sorted by `position`
 * (0 = first month of the year). Positions are numbered from 0 too, but treat them only as a
 * sort key: never use a position as a month number (older data numbered them from 1).
 */

/** Months in calendar order */
export function sortMonths(months: CalendarMonth[]): CalendarMonth[] {
  return months.toSorted((a, b) => a.position - b.position)
}

/** Total number of days in a year */
export function countDaysPerYear(sortedMonths: CalendarMonth[]): number {
  return sortedMonths.reduce((acc, month) => acc + month.days, 0)
}

/** Index of the month after `month`, wrapping to the first month after the last one */
export function nextMonthIndex(month: number, monthsPerYear: number): number {
  return month + 1 >= monthsPerYear ? 0 : month + 1
}

/** Index of the month before `month`, wrapping to the last month before the first one */
export function previousMonthIndex(month: number, monthsPerYear: number): number {
  return month - 1 < 0 ? monthsPerYear - 1 : month - 1
}

/**
 * Number of days since day 1 of the first month of year 0.
 * Negative for dates before year 0.
 */
export function rpgDateToDays(date: RPGDate, sortedMonths: CalendarMonth[]): number {
  // Number(): form inputs can hand over numeric strings
  const daysInPreviousMonths = sortedMonths
    .slice(0, Number(date.month))
    .reduce((acc, month) => acc + month.days, 0)

  return (
    Number(date.year) * countDaysPerYear(sortedMonths) + daysInPreviousMonths + Number(date.day) - 1
  )
}

/** Days from `base` to `target`: positive when `target` is later, negative when earlier */
export function rpgDaysBetween(
  base: RPGDate,
  target: RPGDate,
  sortedMonths: CalendarMonth[]
): number {
  return rpgDateToDays(target, sortedMonths) - rpgDateToDays(base, sortedMonths)
}

/** A missing date (e.g. an event without end date) is never the same as another date */
export function isSameRPGDate(
  a: RPGDate | null | undefined,
  b: RPGDate | null | undefined,
  sortedMonths: CalendarMonth[]
): boolean {
  if (!a || !b) return false

  return rpgDaysBetween(a, b, sortedMonths) === 0
}

/**
 * Sort comparator. With "desc" (the default) it sorts chronologically, oldest first;
 * "asc" reverses that. A missing date sorts last in "desc", first in "asc".
 */
export function compareRPGDates(
  a: RPGDate | null | undefined,
  b: RPGDate | null | undefined,
  order: RPGDateOrder = "desc"
): number {
  const orderFactor = order === "desc" ? 1 : -1

  if (!b) return -1 * orderFactor
  if (!a) return 1 * orderFactor

  if (a.year !== b.year) return (a.year < b.year ? -1 : 1) * orderFactor
  if (a.month !== b.month) return (a.month < b.month ? -1 : 1) * orderFactor
  if (a.day !== b.day) return (a.day < b.day ? -1 : 1) * orderFactor

  return 0
}

/** An i18n key under `entity.calendar.date` and its parameters */
export interface RelativeDateLabel {
  key: string
  params?: Record<string, number>
}

/**
 * Describes how far `target` is from `base`, as an i18n key + params
 * ("today", "in 3 days", "2 years and 1 month ago"…).
 *
 * - "complex" uses today / yesterday / tomorrow / the day before / the day after
 *   for the closest dates, and "In x…" / "x… ago" otherwise.
 * - "compact" always uses the short forms (used for event durations).
 *
 * Distances are counted in calendar units: within a month in days, within a year in
 * months (ignoring days), across years in months grouped into years.
 */
export function describeRelativeDate(
  base: RPGDate,
  target: RPGDate,
  sortedMonths: CalendarMonth[],
  formatting: "compact" | "complex" = "complex"
): RelativeDateLabel {
  const differenceInDays = rpgDaysBetween(base, target, sortedMonths)
  const isFuture = differenceInDays > 0

  if (formatting === "complex") {
    switch (differenceInDays) {
      case 0:
        return { key: "today" }
      case -2:
        return { key: "beforeYesterday" }
      case -1:
        return { key: "yesterday" }
      case 1:
        return { key: "tomorrow" }
      case 2:
        return { key: "afterTomorrow" }
    }
  }

  // xDaysNext, xMonthsAgoCompact…
  const suffix = (isFuture ? "Next" : "Ago") + (formatting === "compact" ? "Compact" : "")
  const [from, to] = isFuture ? [base, target] : [target, base]

  if (from.year === to.year && from.month === to.month) {
    return { key: `xDays${suffix}`, params: { days: to.day - from.day } }
  }

  if (from.year === to.year) {
    return { key: `xMonths${suffix}`, params: { months: to.month - from.month } }
  }

  const monthsPerYear = sortedMonths.length
  const totalMonths = (to.year - from.year) * monthsPerYear + (to.month - from.month)
  const years = Math.trunc(totalMonths / monthsPerYear)
  const months = totalMonths % monthsPerYear

  if (years >= 1 && months) {
    return { key: `xYearsAndMonths${suffix}`, params: { years, months } }
  }
  if (years >= 1) {
    return { key: `xYears${suffix}`, params: { years } }
  }
  return { key: `xMonths${suffix}`, params: { months } }
}
