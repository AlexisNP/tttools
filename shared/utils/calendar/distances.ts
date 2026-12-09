import { isRegularMonth } from "@@/models/CalendarMonth"
import type { DateShift, RPGDate } from "@@/models/Date"
import {
  daysToRPGDate,
  rpgDateToDays,
  rpgDaysBetween,
  weekDaysToDate,
  weekDaysToRPGDate
} from "./days"
import { fitDateToYear, monthDays, type CalendarFrame } from "./frame"

/**
 * How far apart two dates are, in the largest calendar units that fit ("2 years and 1 month
 * ago", "3 days"), and dates moved by an amount of such units. Months are counted among regular
 * months only.
 */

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
 * Distances count whole calendar units: a month only counts once its day is reached
 * (10 Primo → 9 Secundo is still days), so anything under a month is shown in days, and
 * months are grouped into years. When the start day does not exist in the target month
 * (30th → a 28-day month), reaching that month's last day completes the month.
 */
export function describeRelativeDate(
  base: RPGDate,
  target: RPGDate,
  frame: CalendarFrame,
  formatting: "compact" | "complex" = "complex"
): RelativeDateLabel {
  const differenceInDays = rpgDaysBetween(base, target, frame)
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
  const months = wholeMonthsBetween(from, to, frame)

  if (months === 0) {
    return { key: `xDays${suffix}`, params: { days: Math.abs(differenceInDays) } }
  }

  const monthsPerYear = frame.regularMonthsPerYear
  const years = Math.trunc(months / monthsPerYear)
  const remainder = months % monthsPerYear

  if (years >= 1 && remainder) {
    return { key: `xYearsAndMonths${suffix}`, params: { years, months: remainder } }
  }
  if (years >= 1) {
    return { key: `xYears${suffix}`, params: { years } }
  }
  return { key: `xMonths${suffix}`, params: { months: remainder } }
}

/** How long something lasts, in the largest units that fit */
export type DurationLabel =
  | { key: "days"; days: number }
  | { key: "months"; months: number }
  | { key: "years"; years: number }
  | { key: "yearsAndMonths"; years: number; months: number }

/**
 * How long an event lasts from `start` to `end`, both days included: the 3rd to the 4th is
 * 2 days, the 1st to the last day of a month is 1 month. Leftover days after whole months are
 * left out ("1 month", not "1 month and 3 days").
 */
export function describeDuration(
  start: RPGDate,
  end: RPGDate,
  frame: CalendarFrame
): DurationLabel {
  // Counting up to the day after the end includes the end
  const dayAfterEnd = daysToRPGDate(rpgDateToDays(end, frame) + 1, frame)
  const days = Math.max(1, rpgDaysBetween(start, dayAfterEnd, frame))
  const months = wholeMonthsBetween(start, dayAfterEnd, frame)
  if (months === 0) return { key: "days", days }

  const years = Math.trunc(months / frame.regularMonthsPerYear)
  const remainder = months % frame.regularMonthsPerYear
  if (years && remainder) return { key: "yearsAndMonths", years, months: remainder }
  if (years) return { key: "years", years }
  return { key: "months", months: remainder }
}

/**
 * Where a date sits among the regular months: the rank of its month counted from year 0, and
 * its day. A day of extra days comes after all of the previous regular month (its day is
 * "past the end" of that month), and before the next one.
 */
function regularMonthPlace(date: RPGDate, frame: CalendarFrame): [number, number] {
  const month = Number(date.month)
  const rank =
    Number(date.year) * frame.regularMonthsPerYear + (frame.regularMonthsBefore[month] ?? 0)

  if (frame.months[month] && !isRegularMonth(frame.months[month])) return [rank - 1, Infinity]
  return [rank, Number(date.day)]
}

/**
 * Complete months from `from` to a later `to` (0 when less than a month apart). Only regular
 * months count: from extra days, a month is complete once the next regular month is over.
 */
export function wholeMonthsBetween(from: RPGDate, to: RPGDate, frame: CalendarFrame): number {
  const [fromRank, fromDay] = regularMonthPlace(from, frame)
  const [toRank, toDay] = regularMonthPlace(to, frame)
  // When the start day does not exist in the target month, its last day completes the month
  const dayReached =
    toDay >= fromDay || toDay === monthDays(Number(to.month), Number(to.year), frame)

  return Math.max(0, dayReached ? toRank - fromRank : toRank - fromRank - 1)
}

/**
 * The date `shift.amount` units after `date` (before it when negative): what the sidebar's
 * relative math works out. `weekLength` is the calendar's, for weeks (0 without weeks).
 *
 * - Days count every day there is: extra days included, days removed by eras left out.
 * - Weeks count only days with a weekday, `weekLength` of them a week, so the weekday stays the
 *   same over days outside the week. From a day outside the week, they count from the next day
 *   in the week. Without weeks, the date does not move.
 * - Months count regular months only, as month counts do ("in 3 months"): the date keeps its
 *   day, or gets the month's last day when the month is shorter. A day of extra days counts as
 *   the end of the regular month before it, so it lands on a last day too.
 * - Years keep the month and day, else the nearest that exists that year (see `fitDateToYear`).
 *
 * A month or year landing in days an era removes gives the era's last day.
 */
export function shiftDate(
  date: RPGDate,
  shift: DateShift,
  frame: CalendarFrame,
  weekLength = 0
): RPGDate {
  const amount = Math.trunc(Number(shift.amount))
  const from: RPGDate = {
    day: Number(date.day),
    month: Number(date.month),
    year: Number(date.year)
  }
  if (!amount) return from

  switch (shift.unit) {
    case "days":
      return daysToRPGDate(rpgDateToDays(from, frame) + amount, frame)

    case "weeks":
      if (weekLength < 1) return from
      return weekDaysToRPGDate(weekDaysToDate(from, frame) + amount * weekLength, frame)

    case "months": {
      const perYear = frame.regularMonthsPerYear
      if (!perYear) return from

      const [rank, day] = regularMonthPlace(from, frame)
      const target = rank + amount
      const year = Math.floor(target / perYear)
      const regularIndex = target - year * perYear
      const month = frame.months.findIndex(
        (month, index) => isRegularMonth(month) && frame.regularMonthsBefore[index] === regularIndex
      )
      return fitDateToYear({ day, month, year }, frame)
    }

    case "years":
      return fitDateToYear({ ...from, year: from.year + amount }, frame)
  }
}
