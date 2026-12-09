import type { RPGDate, RPGDateOrder } from "@@/models/Date"
import { monthDays, type CalendarFrame } from "./frame"

/**
 * Dates as day numbers, counted from day 1 of the first month of year 0: conversions, spans,
 * comparisons and weekdays.
 */

/**
 * Days (or, with `weekDaysOnly`, days with a weekday) from day 1 of year 0 to day 1 of `year`;
 * negative before year 0. A rule applying every `every` years from `offset` has applied
 * ceil((year - offset) / every) times since year 0, counted negatively before it. Days removed
 * by eras in the years between are left out.
 */
function daysBeforeYear(year: number, frame: CalendarFrame, weekDaysOnly = false): number {
  let days = year * (weekDaysOnly ? frame.baseWeekDaysPerYear : frame.baseDaysPerYear)
  for (const rule of frame.leapRules) {
    if (weekDaysOnly && !frame.inWeek[rule.month]) continue
    days += rule.days * Math.ceil((year - rule.offset) / rule.every)
  }
  for (const [cutYear, cut] of frame.cuts) {
    const removed = weekDaysOnly ? cut.weekDays : cut.days
    // Years 0 to `year` - 1 lose the days; before year 0, years `year` to -1 count negatively
    if (cutYear >= 0 && cutYear < year) days -= removed
    else if (cutYear < 0 && cutYear >= year) days += removed
  }
  return days
}

/** Days (or days with a weekday) from day 1 of a year to `date` in that year, `date` excluded */
function daysIntoYear(date: RPGDate, frame: CalendarFrame, weekDaysOnly = false): number {
  const year = Number(date.year)
  const month = Number(date.month)
  let days = 0
  for (let i = 0; i < month && i < frame.months.length; i++) {
    if (!weekDaysOnly || frame.inWeek[i]) days += monthDays(i, year, frame)
  }
  return days + Number(date.day) - 1
}

/**
 * Number of days since day 1 of the first month of year 0.
 * Negative for dates before year 0.
 */
export function rpgDateToDays(date: RPGDate, frame: CalendarFrame): number {
  // Number(): form inputs can hand over numeric strings
  return daysBeforeYear(Number(date.year), frame) + daysIntoYear(date, frame)
}

/** The date `days` days after day 1 of the first month of year 0 (inverse of `rpgDateToDays`) */
export function daysToRPGDate(days: number, frame: CalendarFrame): RPGDate {
  // Guess the year from the average year, then fix the guess (off by a year or two at most)
  let year = Math.floor(days / frame.averageDaysPerYear)
  while (daysBeforeYear(year, frame) > days) year--
  while (daysBeforeYear(year + 1, frame) <= days) year++

  let rest = days - daysBeforeYear(year, frame)
  let month = 0
  // Months with no days that year (leap-only extra days) are passed over
  while (month < frame.months.length - 1 && rest >= monthDays(month, year, frame)) {
    rest -= monthDays(month, year, frame)
    month++
  }
  return { day: rest + 1, month, year }
}

/** First and last day of a month (no days that year: the last day comes before the first) */
export function monthBounds(month: number, year: number, frame: CalendarFrame): [RPGDate, RPGDate] {
  const days = frame.months[month] ? monthDays(month, year, frame) : 1
  return [
    { day: 1, month, year },
    { day: days, month, year }
  ]
}

/** First day of `fromYear` and last day of `toYear` (defaults to the same year) */
export function yearBounds(
  fromYear: number,
  frame: CalendarFrame,
  toYear: number = fromYear
): [RPGDate, RPGDate] {
  // The last month may have no days that year: take the day before the next year
  return [
    { day: 1, month: 0, year: fromYear },
    daysToRPGDate(daysBeforeYear(toYear + 1, frame) - 1, frame)
  ]
}

/**
 * An event's span in days, both ends included. Without an end date, or with an end before
 * the start, the event lasts its start day only.
 */
export function rpgSpanInDays(
  start: RPGDate,
  end: RPGDate | null | undefined,
  frame: CalendarFrame
): [number, number] {
  const first = rpgDateToDays(start, frame)
  const last = end ? rpgDateToDays(end, frame) : first
  return [first, Math.max(first, last)]
}

/** Whether `date` falls within the span from `start` to `end` (both included) */
export function isRPGDateInSpan(
  date: RPGDate,
  start: RPGDate,
  end: RPGDate | null | undefined,
  frame: CalendarFrame
): boolean {
  const day = rpgDateToDays(date, frame)
  const [first, last] = rpgSpanInDays(start, end, frame)
  return first <= day && day <= last
}

/** Whether two spans share at least one day */
export function rpgSpansOverlap(
  a: [RPGDate, RPGDate | null | undefined],
  b: [RPGDate, RPGDate | null | undefined],
  frame: CalendarFrame
): boolean {
  const [aFirst, aLast] = rpgSpanInDays(a[0], a[1], frame)
  const [bFirst, bLast] = rpgSpanInDays(b[0], b[1], frame)
  return aFirst <= bLast && bFirst <= aLast
}

/** Days from `base` to `target`: positive when `target` is later, negative when earlier */
export function rpgDaysBetween(base: RPGDate, target: RPGDate, frame: CalendarFrame): number {
  return rpgDateToDays(target, frame) - rpgDateToDays(base, frame)
}

/** `n` modulo `m`, between 0 and m - 1 even for negative `n` (unlike `%`) */
function positiveModulo(n: number, m: number): number {
  return ((n % m) + m) % m
}

/**
 * Days with a weekday since day 1 of year 0, up to `date` (excluded); negative before year 0.
 * A date outside the week counts as the next day in the week would.
 */
export function weekDaysToDate(date: RPGDate, frame: CalendarFrame): number {
  return daysBeforeYear(Number(date.year), frame, true) + daysIntoYear(date, frame, true)
}

/**
 * The day in the week that has `weekDays` days with a weekday before it since day 1 of year 0
 * (inverse of `weekDaysToDate` for days in the week): days outside the week are passed over.
 */
export function weekDaysToRPGDate(weekDays: number, frame: CalendarFrame): RPGDate {
  // Without days in the week (no regular month: broken data), days are all there is to count
  if (frame.baseWeekDaysPerYear <= 0) return daysToRPGDate(weekDays, frame)

  // Guess the year from the average year, then fix the guess, as `daysToRPGDate` does
  const averageWeekDays = frame.leapRules.reduce(
    (acc, rule) => acc + (frame.inWeek[rule.month] ? rule.days / rule.every : 0),
    frame.baseWeekDaysPerYear
  )
  let year = Math.floor(weekDays / averageWeekDays)
  while (daysBeforeYear(year, frame, true) > weekDays) year--
  while (daysBeforeYear(year + 1, frame, true) <= weekDays) year++

  let rest = weekDays - daysBeforeYear(year, frame, true)
  let month = 0
  // Months outside the week, and months with no days that year, hold none of the days counted
  while (month < frame.months.length - 1) {
    const length = frame.inWeek[month] ? monthDays(month, year, frame) : 0
    if (rest < length) break
    rest -= length
    month++
  }
  return { day: rest + 1, month, year }
}

/**
 * Index of the weekday `date` falls on, for a calendar with weeks of `weekLength` days (at
 * least 1) whose year 0 starts on weekday `weekStart`. Weeks run on across months and years,
 * and over extra days outside the week, which have no weekday (null).
 */
export function weekdayOf(
  date: RPGDate,
  frame: CalendarFrame,
  weekLength: number,
  weekStart: number
): number | null {
  if (frame.inWeek[Number(date.month)] === false) return null
  return positiveModulo(weekStart + weekDaysToDate(date, frame), weekLength)
}

/**
 * The `weekStart` that makes `today` fall on weekday `todayWeekday` (inverse of `weekdayOf`):
 * the calendar form asks which weekday today is, as year 0 means little to a GM. When today is
 * outside the week, `todayWeekday` is the weekday of the next day in the week.
 */
export function weekStartFromToday(
  today: RPGDate,
  todayWeekday: number,
  frame: CalendarFrame,
  weekLength: number
): number {
  return positiveModulo(todayWeekday - weekDaysToDate(today, frame), weekLength)
}

/** A missing date (e.g. an event without end date) is never the same as another date */
export function isSameRPGDate(
  a: RPGDate | null | undefined,
  b: RPGDate | null | undefined,
  frame: CalendarFrame
): boolean {
  if (!a || !b) return false

  return rpgDaysBetween(a, b, frame) === 0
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
