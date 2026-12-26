import type { EventRepeat } from "@@/models/CalendarEvent"
import { isRegularMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import { leapCycle } from "@@/models/LeapRule"
import { rpgDateToDays, rpgDaysBetween } from "./days"
import { isRemovedDate, monthDays, uncutMonthDays, type CalendarFrame } from "./frame"

/**
 * The dates monthly and yearly repeats step through, and the shortest gap between two of them
 * (see occurrences.ts for the occurrences themselves).
 */

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a
}

/**
 * Steps of a monthly or yearly repeat walked one by one at most: past this, a rule's cycle is
 * not worked out in full.
 */
export const REPEAT_CYCLE_LIMIT = 10_000

export const REPEAT_STEPS_MAX = 2 * REPEAT_CYCLE_LIMIT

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
  alwaysFits: boolean
  /**
   * Steps from 0 on whose date would exist but for an era ending its year early, in order:
   * they break the cycle, as they do not come round again
   */
  removedSteps: number[]
}

function shortestMonth(month: number, frame: CalendarFrame): number {
  return (frame.monthRules[month] ?? []).reduce(
    (days, rule) => days + Math.min(0, rule.days),
    Number(frame.months[month]?.days) || 0
  )
}

export function repeatGapFits(
  length: number,
  repeat: Pick<EventRepeat, "unit" | "every">,
  start: RPGDate,
  frame: CalendarFrame
): boolean {
  if (length <= 1) return true
  if (repeat.unit !== "day" && !frame.cuts.size) {
    const lengths = frame.months.flatMap((month, index) =>
      repeat.unit === "year" || isRegularMonth(month) ? [shortestMonth(index, frame)] : []
    )
    const shortestStep =
      repeat.unit === "year"
        ? lengths.reduce((days, month) => days + Math.max(0, month), 0)
        : Math.min(...lengths)
    if (length <= repeat.every * shortestStep) return true
  }
  return length <= shortestRepeatGap(repeat, start, frame)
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

  const alwaysFits = (month: number) => !frame.cuts.size && shortestMonth(month, frame) >= day

  // Month lengths, and days between steps, come round again with the leap rules' cycle
  const leapYears = leapCycle(frame.leapRules)
  const cutYears = [...frame.cuts.keys()].sort((a, b) => a - b)

  if (unit === "year") {
    return {
      dateOf: (n) => at(month, firstYear + n * every),
      stepBefore: (date) => Math.floor((Number(date.year) - firstYear) / every),
      cycle: leapYears / gcd(every, leapYears),
      alwaysFits: alwaysFits(month),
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
    alwaysFits: regularMonths.every(alwaysFits),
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
