import { isMonthInWeek, isRegularMonth, type CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import { compareEraDates, type Era, type EraCalendar } from "@@/models/Era"
import { leapRuleAppliesIn, type LeapRule } from "@@/models/LeapRule"

/**
 * A calendar's frame: what date arithmetic needs to know about it (months in calendar order,
 * leap rules, eras), and the lengths of its months and years, which depend on the year.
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
export function uncutMonthDays(month: number, year: number, frame: CalendarFrame): number {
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

/**
 * The date in the month `step` months after `date`'s (1 or -1), across years, as the calendar's
 * month arrows move: blocks of extra days are stepped through like months, and months with no
 * days that year (extra days only leap years have, months an era removes) are passed over. The
 * date keeps its day, or gets the month's last day when the month is shorter.
 */
export function stepMonth(date: RPGDate, step: 1 | -1, frame: CalendarFrame): RPGDate {
  const count = frame.months.length
  let month = Number(date.month)
  let year = Number(date.year)

  // Every month may be empty in broken data: give up after going round twice
  for (let tries = 0; tries < 2 * count; tries++) {
    month += step
    if (month >= count) {
      month = 0
      year++
    } else if (month < 0) {
      month = count - 1
      year--
    }
    if (monthDays(month, year, frame) > 0) break
  }

  return {
    day: Math.max(1, Math.min(Number(date.day), monthDays(month, year, frame))),
    month,
    year
  }
}

/** Index of the month after `month`, wrapping to the first month after the last one */
export function nextMonthIndex(month: number, monthsPerYear: number): number {
  return month + 1 >= monthsPerYear ? 0 : month + 1
}

/** Index of the month before `month`, wrapping to the last month before the first one */
export function previousMonthIndex(month: number, monthsPerYear: number): number {
  return month - 1 < 0 ? monthsPerYear - 1 : month - 1
}
