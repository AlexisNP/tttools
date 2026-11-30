import type { EventRepeat } from "@@/models/CalendarEvent"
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

/** The date `days` days after day 1 of the first month of year 0 (inverse of `rpgDateToDays`) */
export function daysToRPGDate(days: number, sortedMonths: CalendarMonth[]): RPGDate {
  const year = Math.floor(days / countDaysPerYear(sortedMonths))
  let rest = days - year * countDaysPerYear(sortedMonths)
  let month = 0
  while (month < sortedMonths.length - 1 && rest >= sortedMonths[month]!.days) {
    rest -= sortedMonths[month]!.days
    month++
  }
  return { day: rest + 1, month, year }
}

/** First and last day of a month */
export function monthBounds(
  month: number,
  year: number,
  sortedMonths: CalendarMonth[]
): [RPGDate, RPGDate] {
  const days = sortedMonths[month]?.days ?? 1
  return [
    { day: 1, month, year },
    { day: days, month, year }
  ]
}

/** First day of `fromYear` and last day of `toYear` (defaults to the same year) */
export function yearBounds(
  fromYear: number,
  sortedMonths: CalendarMonth[],
  toYear: number = fromYear
): [RPGDate, RPGDate] {
  const last = sortedMonths.length - 1
  return [
    { day: 1, month: 0, year: fromYear },
    { day: sortedMonths[last]?.days ?? 1, month: last, year: toYear }
  ]
}

/**
 * An event's span in days, both ends included. Without an end date, or with an end before
 * the start, the event lasts its start day only.
 */
export function rpgSpanInDays(
  start: RPGDate,
  end: RPGDate | null | undefined,
  sortedMonths: CalendarMonth[]
): [number, number] {
  const first = rpgDateToDays(start, sortedMonths)
  const last = end ? rpgDateToDays(end, sortedMonths) : first
  return [first, Math.max(first, last)]
}

/** Whether `date` falls within the span from `start` to `end` (both included) */
export function isRPGDateInSpan(
  date: RPGDate,
  start: RPGDate,
  end: RPGDate | null | undefined,
  sortedMonths: CalendarMonth[]
): boolean {
  const day = rpgDateToDays(date, sortedMonths)
  const [first, last] = rpgSpanInDays(start, end, sortedMonths)
  return first <= day && day <= last
}

/** Whether two spans share at least one day */
export function rpgSpansOverlap(
  a: [RPGDate, RPGDate | null | undefined],
  b: [RPGDate, RPGDate | null | undefined],
  sortedMonths: CalendarMonth[]
): boolean {
  const [aFirst, aLast] = rpgSpanInDays(a[0], a[1], sortedMonths)
  const [bFirst, bLast] = rpgSpanInDays(b[0], b[1], sortedMonths)
  return aFirst <= bLast && bFirst <= aLast
}

/** Days from `base` to `target`: positive when `target` is later, negative when earlier */
export function rpgDaysBetween(
  base: RPGDate,
  target: RPGDate,
  sortedMonths: CalendarMonth[]
): number {
  return rpgDateToDays(target, sortedMonths) - rpgDateToDays(base, sortedMonths)
}

/** `n` modulo `m`, between 0 and m - 1 even for negative `n` (unlike `%`) */
function positiveModulo(n: number, m: number): number {
  return ((n % m) + m) % m
}

/**
 * Index of the weekday `date` falls on, for a calendar with weeks of `weekLength` days (at
 * least 1) whose year 0 starts on weekday `weekStart`. Weeks run on across months and years,
 * so the weekday of a month's first day gives the blank cells before it in the month grid.
 */
export function weekdayOf(
  date: RPGDate,
  sortedMonths: CalendarMonth[],
  weekLength: number,
  weekStart: number
): number {
  return positiveModulo(weekStart + rpgDateToDays(date, sortedMonths), weekLength)
}

/**
 * The `weekStart` that makes `today` fall on weekday `todayWeekday` (inverse of `weekdayOf`):
 * the calendar form asks which weekday today is, as year 0 means little to a GM.
 */
export function weekStartFromToday(
  today: RPGDate,
  todayWeekday: number,
  sortedMonths: CalendarMonth[],
  weekLength: number
): number {
  return positiveModulo(todayWeekday - rpgDateToDays(today, sortedMonths), weekLength)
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
 * Distances count whole calendar units: a month only counts once its day is reached
 * (10 Primo → 9 Secundo is still days), so anything under a month is shown in days, and
 * months are grouped into years. When the start day does not exist in the target month
 * (30th → a 28-day month), reaching that month's last day completes the month.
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
  const months = wholeMonthsBetween(from, to, sortedMonths)

  if (months === 0) {
    return { key: `xDays${suffix}`, params: { days: Math.abs(differenceInDays) } }
  }

  const monthsPerYear = sortedMonths.length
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
  sortedMonths: CalendarMonth[]
): DurationLabel {
  // Counting up to the day after the end includes the end
  const dayAfterEnd = daysToRPGDate(rpgDateToDays(end, sortedMonths) + 1, sortedMonths)
  const days = Math.max(1, rpgDaysBetween(start, dayAfterEnd, sortedMonths))
  const months = wholeMonthsBetween(start, dayAfterEnd, sortedMonths)
  if (months === 0) return { key: "days", days }

  const years = Math.trunc(months / sortedMonths.length)
  const remainder = months % sortedMonths.length
  if (years && remainder) return { key: "yearsAndMonths", years, months: remainder }
  if (years) return { key: "years", years }
  return { key: "months", months: remainder }
}

/** Complete months from `from` to a later `to` (0 when less than a month apart) */
export function wholeMonthsBetween(
  from: RPGDate,
  to: RPGDate,
  sortedMonths: CalendarMonth[]
): number {
  const monthsPerYear = sortedMonths.length
  const months =
    (Number(to.year) - Number(from.year)) * monthsPerYear + (Number(to.month) - Number(from.month))
  const lastDayOfTargetMonth = sortedMonths[Number(to.month)]?.days ?? 0
  const dayReached = Number(to.day) >= Number(from.day) || Number(to.day) === lastDayOfTargetMonth

  return Math.max(0, dayReached ? months : months - 1)
}

/**
 * Fewest days between the starts of two consecutive occurrences of a repeated event starting
 * on day `day` of a month. Monthly repeats skip months too short for that day, which can only
 * lengthen the gap.
 */
export function shortestRepeatGap(
  repeat: Pick<EventRepeat, "unit" | "every">,
  day: number,
  sortedMonths: CalendarMonth[]
): number {
  const daysPerYear = countDaysPerYear(sortedMonths)
  if (repeat.unit === "day") return repeat.every
  if (repeat.unit === "year") return repeat.every * daysPerYear

  const monthsPerYear = sortedMonths.length
  const fits = (month: number) => (sortedMonths[month]?.days ?? 0) >= day
  // Days in the `count` months from `month` on (wrapping into the next years)
  const daysIn = (month: number, count: number) => {
    let days = Math.floor(count / monthsPerYear) * daysPerYear
    for (let i = 0; i < count % monthsPerYear; i++) {
      days += sortedMonths[(month + i) % monthsPerYear]!.days
    }
    return days
  }

  let shortest = Infinity
  for (let month = 0; month < monthsPerYear; month++) {
    if (!fits(month)) continue
    // Next month the event lands on: after `monthsPerYear` steps it is back to `month` at worst
    for (let steps = 1; steps <= monthsPerYear; steps++) {
      if (fits((month + steps * repeat.every) % monthsPerYear)) {
        shortest = Math.min(shortest, daysIn(month, steps * repeat.every))
        break
      }
    }
  }
  return shortest
}

/** A problem with an event's dates or repeat rule, against its calendar's months */
export interface EventDateIssue {
  field: "startDate" | "endDate" | "repeatUntil" | "repeat"
  code: "month_out_of_year" | "day_out_of_month" | "before_start" | "longer_than_interval"
}

/**
 * Checks event dates against a calendar: each date's month must exist in the year and its day
 * in the month, and the end (if any) must not come before the start.
 *
 * For a repeated event, the repeat's end date is checked the same way, and an occurrence may
 * not last longer than the gap to the next one (occurrences of a series never overlap).
 */
export function eventDateIssues(
  start: RPGDate,
  end: RPGDate | null | undefined,
  sortedMonths: CalendarMonth[],
  repeat?: Pick<EventRepeat, "unit" | "every" | "until"> | null
): EventDateIssue[] {
  const issues: EventDateIssue[] = []

  const check = (field: EventDateIssue["field"], date: RPGDate) => {
    const month = sortedMonths[date.month]
    if (!Number.isInteger(date.month) || !month) {
      issues.push({ field, code: "month_out_of_year" })
      return false
    }
    if (date.day < 1 || date.day > month.days) {
      issues.push({ field, code: "day_out_of_month" })
      return false
    }
    return true
  }

  const startIsValid = check("startDate", start)
  const endIsValid = !end || check("endDate", end)
  const untilIsValid = !repeat?.until || check("repeatUntil", repeat.until)

  if (!startIsValid) return issues

  if (end && endIsValid && rpgDaysBetween(start, end, sortedMonths) < 0) {
    issues.push({ field: "endDate", code: "before_start" })
  } else if (end && endIsValid && repeat) {
    const length = rpgDaysBetween(start, end, sortedMonths) + 1
    if (length > shortestRepeatGap(repeat, start.day, sortedMonths)) {
      issues.push({ field: "repeat", code: "longer_than_interval" })
    }
  }

  if (repeat?.until && untilIsValid && rpgDaysBetween(start, repeat.until, sortedMonths) < 0) {
    issues.push({ field: "repeatUntil", code: "before_start" })
  }

  return issues
}
