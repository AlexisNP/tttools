import type { EventRepeat } from "@@/models/CalendarEvent"
import { isMonthInWeek, isRegularMonth, type CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate, RPGDateOrder } from "@@/models/Date"
import { compareEraDates, type Era, type EraCalendar } from "@@/models/Era"
import { leapCycle, leapRuleAppliesIn, type LeapRule } from "@@/models/LeapRule"

/**
 * Pure date arithmetic for RPG calendars.
 *
 * A date's `month` is the month's index in the calendar sorted by `position`
 * (0 = first month of the year). Positions are numbered from 0 too, but treat them only as a
 * sort key: never use a position as a month number (older data numbered them from 1).
 *
 * "Months" include blocks of extra days (days outside the regular months): they have dates
 * like any month, but month counts ("2 months ago") skip them. Leap rules make some months
 * longer (or shorter) in some years, so a month's length, and a year's, depend on the year.
 *
 * Eras ending their year early cut that year short: the days after the era's end never happen
 * (they have no date and no weekday), and the next day is the first day of the next year.
 * Month counts ignore cuts: a month a cut removes still counts, like a month without days.
 */

/** Months in calendar order */
export function sortMonths(months: CalendarMonth[]): CalendarMonth[] {
  return months.toSorted((a, b) => a.position - b.position)
}

/** A year an era ends early: its last day, and the days the cut removes from it */
export interface YearCut {
  /** The year's last day: the days after it, that year, never happen */
  end: RPGDate
  /** Days removed from the year */
  days: number
  /** Days with a weekday removed from the year */
  weekDays: number
}

/**
 * What date arithmetic needs to know about a calendar, worked out once: its months in calendar
 * order, its leap rules and its eras. Build it with `calendarFrame`.
 */
export interface CalendarFrame {
  /** Months in calendar order (a date's `month` is an index here) */
  months: CalendarMonth[]
  leapRules: LeapRule[]
  eras: Era[]
  /** Years eras end early, by year */
  cuts: Map<number, YearCut>
  /** Leap rules of each month, in the same order as `months` */
  monthRules: LeapRule[][]
  /** Whether each month's days have weekdays */
  inWeek: boolean[]
  /** Regular months before each month (for a regular month, its rank among them) */
  regularMonthsBefore: number[]
  regularMonthsPerYear: number
  /** Days in a year without leap days */
  baseDaysPerYear: number
  /** Days with a weekday in a year without leap days */
  baseWeekDaysPerYear: number
  /** Average days per year, leap days included (days removed by eras left in) */
  averageDaysPerYear: number
}

/** A calendar's frame, from its months (in any order), leap rules and eras */
export function calendarFrame(
  months: CalendarMonth[],
  leapRules: LeapRule[] = [],
  eras: Era[] = []
): CalendarFrame {
  const sorted = sortMonths(months)
  const inWeek = sorted.map(isMonthInWeek)
  const regularMonthsBefore: number[] = []
  let regular = 0
  for (const month of sorted) {
    regularMonthsBefore.push(regular)
    if (isRegularMonth(month)) regular++
  }
  // Number(): form inputs can hand over numeric strings, or "" while being typed in
  const baseDaysPerYear = sorted.reduce((acc, month) => acc + (Number(month.days) || 0), 0)

  const frame: CalendarFrame = {
    months: sorted,
    leapRules,
    eras,
    cuts: new Map(),
    monthRules: sorted.map((_, index) => leapRules.filter((rule) => rule.month === index)),
    inWeek,
    regularMonthsBefore,
    regularMonthsPerYear: regular,
    baseDaysPerYear,
    baseWeekDaysPerYear: sorted.reduce(
      (acc, month, i) => acc + (inWeek[i] ? Number(month.days) || 0 : 0),
      0
    ),
    averageDaysPerYear: leapRules.reduce(
      (acc, rule) => acc + rule.days / rule.every,
      baseDaysPerYear
    )
  }
  frame.cuts = yearCuts(eras, frame)
  return frame
}

/**
 * The years eras end early, from eras ending their year (and having an end in one of the
 * calendar's months). Should two eras end the same year early, the earlier end cuts it.
 */
function yearCuts(eras: Era[], frame: CalendarFrame): Map<number, YearCut> {
  const ends = eras
    .flatMap((era) => (era.endsYear && era.end ? [era.end] : []))
    .map((end) => ({ day: Number(end.day), month: Number(end.month), year: Number(end.year) }))
    .filter((end) => frame.months[end.month])
    .sort(compareEraDates)

  const cuts = new Map<number, YearCut>()
  for (const end of ends) {
    if (cuts.has(end.year)) continue

    let days = 0
    let weekDays = 0
    frame.months.forEach((_, index) => {
      const length = uncutMonthDays(index, end.year, frame)
      const removed =
        index < end.month ? 0 : index === end.month ? Math.max(0, length - end.day) : length
      days += removed
      if (frame.inWeek[index]) weekDays += removed
    })
    cuts.set(end.year, { end, days, weekDays })
  }
  return cuts
}

/** Days in a month in `year`, leap days included, as if no era cut the year short */
function uncutMonthDays(month: number, year: number, frame: CalendarFrame): number {
  const base = frame.months[Number(month)]?.days
  if (base === undefined) return 0

  return (frame.monthRules[Number(month)] ?? []).reduce(
    (acc, rule) => acc + (leapRuleAppliesIn(rule, Number(year)) ? rule.days : 0),
    Number(base) || 0
  )
}

/**
 * Days in a month in `year`, leap days included (0 for a month the calendar does not have).
 * In a year an era ends early, the months after its end have none, and its month ends with it.
 */
export function monthDays(month: number, year: number, frame: CalendarFrame): number {
  const days = uncutMonthDays(month, year, frame)
  const cut = frame.cuts.get(Number(year))
  if (!cut || Number(month) < cut.end.month) return days
  return Number(month) === cut.end.month ? Math.min(days, cut.end.day) : 0
}

/** Days in `year`, leap days included and days removed by an era left out */
export function daysInYear(year: number, frame: CalendarFrame): number {
  return (
    frame.leapRules.reduce(
      (acc, rule) => acc + (leapRuleAppliesIn(rule, Number(year)) ? rule.days : 0),
      frame.baseDaysPerYear
    ) - (frame.cuts.get(Number(year))?.days ?? 0)
  )
}

/**
 * Whether a leap rule changes the length of a month in `year` (rules cancelling out do not).
 * An era cutting the year short does not make it a leap year.
 */
export function isLeapYear(year: number, frame: CalendarFrame): boolean {
  return frame.months.some(
    (month, index) => uncutMonthDays(index, year, frame) !== Number(month.days)
  )
}

/** Whether `date` is one of the days an era ending its year early removes */
export function isRemovedDate(date: RPGDate, frame: CalendarFrame): boolean {
  const cut = frame.cuts.get(Number(date.year))
  return cut !== undefined && compareEraDates(date, cut.end) > 0
}

/** What era checks need to know about the frame's calendar (see `EraCalendar`) */
export function frameEraCalendar(frame: CalendarFrame): EraCalendar {
  return {
    monthCount: frame.months.length,
    monthDays: (month, year) => uncutMonthDays(month, year, frame)
  }
}

/**
 * The date nearest to `date` that exists, in the same year: its month, else (a block of extra
 * days missing that year) the next month with days that year, else the last one; its day, else
 * the month's last day that year (a leap day outside leap years).
 */
export function fitDateToYear(date: RPGDate, frame: CalendarFrame): RPGDate {
  const year = Number(date.year)
  let month = Number(date.month)

  if (monthDays(month, year, frame) === 0) {
    const withDays = frame.months
      .map((_, index) => index)
      .filter((index) => monthDays(index, year, frame) > 0)
    month = withDays.find((index) => index > month) ?? withDays.at(-1) ?? month
  }

  const day = Math.min(Math.max(1, Number(date.day)), monthDays(month, year, frame))
  return { day, month, year }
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

/** Days with a weekday since day 1 of year 0, up to `date` (excluded) */
function weekDaysToDate(date: RPGDate, frame: CalendarFrame): number {
  return daysBeforeYear(Number(date.year), frame, true) + daysIntoYear(date, frame, true)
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

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a
}

/**
 * Steps of a monthly or yearly repeat walked one by one at most: past this, a rule's cycle is
 * not worked out in full.
 */
export const REPEAT_CYCLE_LIMIT = 10_000

/**
 * The dates a monthly or yearly repeat steps through, from its start date. Step n of a yearly
 * repeat is the same month n × `every` years later; step n of a monthly repeat is the regular
 * month n × `every` regular months later (extra days are stepped over).
 */
export interface RepeatSteps {
  /**
   * Step `n`'s date, or null when its month is too short for the start day that year, or an
   * era removes the day
   */
  dateOf(n: number): RPGDate | null
  /** A step no later than the first one on `date` or after it (where to start looking) */
  stepBefore(date: RPGDate): number
  /**
   * Steps after which months, and their lengths, come round again (days eras remove aside:
   * they only happen once)
   */
  cycle: number
  /**
   * Steps from 0 on whose date would exist but for an era ending its year early, in order:
   * they break the cycle, as they do not come round again
   */
  removedSteps: number[]
}

/**
 * Steps of a monthly or yearly repeat from `start`. Null for a monthly repeat from extra days,
 * which has no month to step from.
 */
export function repeatSteps(
  start: RPGDate,
  unit: "month" | "year",
  every: number,
  frame: CalendarFrame
): RepeatSteps | null {
  const day = Number(start.day)
  const month = Number(start.month)
  const firstYear = Number(start.year)
  const at = (month: number, year: number): RPGDate | null =>
    monthDays(month, year, frame) >= day ? { day, month, year } : null
  // Steps fitting their month, but on a day an era removes
  const isRemoved = (month: number, year: number) =>
    uncutMonthDays(month, year, frame) >= day && isRemovedDate({ day, month, year }, frame)

  // Month lengths, and days between steps, come round again with the leap rules' cycle
  const leapYears = leapCycle(frame.leapRules)
  const cutYears = [...frame.cuts.keys()].sort((a, b) => a - b)

  if (unit === "year") {
    return {
      dateOf: (n) => at(month, firstYear + n * every),
      stepBefore: (date) => Math.floor((Number(date.year) - firstYear) / every),
      cycle: leapYears / gcd(every, leapYears),
      removedSteps: cutYears.flatMap((year) => {
        const n = (year - firstYear) / every
        return Number.isInteger(n) && n >= 0 && isRemoved(month, year) ? [n] : []
      })
    }
  }

  if (!frame.months[month] || !isRegularMonth(frame.months[month])) return null

  // Regular months are ranked from year 0
  const perYear = frame.regularMonthsPerYear
  const regularMonths = frame.months.flatMap((m, index) => (isRegularMonth(m) ? [index] : []))
  const rankOf = (date: RPGDate) =>
    Number(date.year) * perYear + (frame.regularMonthsBefore[Number(date.month)] ?? 0)
  const firstRank = rankOf(start)
  const period = perYear * leapYears

  return {
    dateOf: (n) => {
      const rank = firstRank + n * every
      const year = Math.floor(rank / perYear)
      return at(regularMonths[rank - year * perYear]!, year)
    },
    stepBefore: (date) => Math.floor((rankOf(date) - firstRank) / every),
    cycle: period / gcd(every, period),
    // The steps landing in each cut year's regular months
    removedSteps: cutYears.flatMap((year) =>
      regularMonths.flatMap((month, rank) => {
        const n = (year * perYear + rank - firstRank) / every
        return Number.isInteger(n) && n >= 0 && isRemoved(month, year) ? [n] : []
      })
    )
  }
}

/**
 * Fewest days between the starts of two consecutive occurrences of a repeated event starting
 * on `start`. Monthly and yearly repeats skip months too short for the start day (leap days
 * only come back in leap years), which can only lengthen the gap. Days removed by an era
 * ending its year early shorten the gaps around them, which are looked at too. Exact unless
 * the rule's cycle is longer than `REPEAT_CYCLE_LIMIT` steps, when only that many are looked
 * at. Infinity for a monthly repeat from extra days.
 */
export function shortestRepeatGap(
  repeat: Pick<EventRepeat, "unit" | "every">,
  start: RPGDate,
  frame: CalendarFrame
): number {
  if (repeat.unit === "day") return repeat.every

  // Away from the days eras remove, gaps come round again with the cycle: the steps up to the
  // cycle's end, as if no era cut a year short, cover them all
  const uncut: CalendarFrame = frame.cuts.size ? { ...frame, cuts: new Map() } : frame
  const cycleSteps = repeatSteps(start, repeat.unit, repeat.every, uncut)
  const steps = repeatSteps(start, repeat.unit, repeat.every, frame)
  if (!steps || !cycleSteps) return Infinity

  let shortest = Infinity
  let previous = rpgDateToDays(start, uncut)
  for (let n = 1; n <= Math.min(cycleSteps.cycle, REPEAT_CYCLE_LIMIT); n++) {
    const date = cycleSteps.dateOf(n)
    if (!date) continue
    const days = rpgDateToDays(date, uncut)
    shortest = Math.min(shortest, days - previous)
    previous = days
  }

  // Except across the days eras remove: from the last occurrence before each cut year (or the
  // start) to the first one after it
  for (const year of frame.cuts.keys()) {
    if (year < Number(start.year)) continue

    let n = Math.max(0, steps.stepBefore({ day: 1, month: 0, year }))
    for (let tries = 0; n > 0 && !steps.dateOf(n) && tries < REPEAT_CYCLE_LIMIT; tries++) n--
    let before = steps.dateOf(n)
    for (let tries = 0; before && tries < REPEAT_CYCLE_LIMIT; tries++) {
      const date = steps.dateOf(++n)
      if (!date) continue
      shortest = Math.min(shortest, rpgDaysBetween(before, date, frame))
      if (Number(date.year) > year) break
      before = date
    }
  }
  return shortest
}

/** A problem with an event's dates or repeat rule, against its calendar's months */
export interface EventDateIssue {
  field: "startDate" | "endDate" | "repeatUntil" | "repeat"
  code:
    | "month_out_of_year"
    | "day_out_of_month"
    /** On a day an era ending its year early removes */
    | "after_year_end"
    | "before_start"
    | "longer_than_interval"
    | "monthly_on_extra_days"
}

/**
 * Checks event dates against a calendar: each date's month must exist in the year and its day
 * in the month (and not be removed by an era ending its year early), and the end (if any) must
 * not come before the start.
 *
 * For a repeated event, the repeat's end date is checked the same way, and an occurrence may
 * not last longer than the gap to the next one (occurrences of a series never overlap). Extra
 * days do not repeat monthly: monthly repeats only count regular months.
 */
export function eventDateIssues(
  start: RPGDate,
  end: RPGDate | null | undefined,
  frame: CalendarFrame,
  repeat?: Pick<EventRepeat, "unit" | "every" | "until"> | null
): EventDateIssue[] {
  const issues: EventDateIssue[] = []

  const check = (field: EventDateIssue["field"], date: RPGDate) => {
    if (!Number.isInteger(date.month) || !frame.months[date.month]) {
      issues.push({ field, code: "month_out_of_year" })
      return false
    }
    if (isRemovedDate(date, frame)) {
      issues.push({ field, code: "after_year_end" })
      return false
    }
    // Leap days only exist in some years, and leap-only extra days have no days in the others
    if (date.day < 1 || date.day > monthDays(date.month, date.year, frame)) {
      issues.push({ field, code: "day_out_of_month" })
      return false
    }
    return true
  }

  const startIsValid = check("startDate", start)
  const endIsValid = !end || check("endDate", end)
  const untilIsValid = !repeat?.until || check("repeatUntil", repeat.until)

  if (!startIsValid) return issues

  if (repeat?.unit === "month" && !isRegularMonth(frame.months[start.month]!)) {
    issues.push({ field: "repeat", code: "monthly_on_extra_days" })
  }

  if (end && endIsValid && rpgDaysBetween(start, end, frame) < 0) {
    issues.push({ field: "endDate", code: "before_start" })
  } else if (end && endIsValid && repeat) {
    const length = rpgDaysBetween(start, end, frame) + 1
    if (length > shortestRepeatGap(repeat, start, frame)) {
      issues.push({ field: "repeat", code: "longer_than_interval" })
    }
  }

  if (repeat?.until && untilIsValid && rpgDaysBetween(start, repeat.until, frame) < 0) {
    issues.push({ field: "repeatUntil", code: "before_start" })
  }

  return issues
}
