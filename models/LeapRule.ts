import { z } from "zod"
import { isRegularMonth, type CalendarMonth } from "./CalendarMonth"

/**
 * A leap rule adds days to a month (or removes them) every few years. A month's rules add up,
 * so the Gregorian February is +1 every 4 years, -1 every 100 and +1 every 400 (all from
 * year 0). A block of 0 extra days with a rule is a leap festival day.
 */
export interface LeapRule {
  /** Index of the month in calendar order, like a date's `month` */
  month: number
  /** Days added in the years the rule applies to; negative to remove days */
  days: number
  /** The rule applies every `every` years… */
  every: number
  /** …from year `offset` on, both ways (0 to `every` - 1) */
  offset: number
}

export const LEAP_MAX_RULES = 12
/** Most days a single rule adds or removes */
export const LEAP_MAX_DAYS = 31
export const LEAP_MAX_EVERY = 10_000
/**
 * Longest cycle of a month's rules worked out year by year. Past it, a month's shortest and
 * longest lengths are estimated as if all its rules could apply together.
 */
export const LEAP_CYCLE_LIMIT = 100_000

export const leapRuleSchema = z
  .object({
    month: z.number().int().min(0),
    days: z
      .number()
      .int()
      .min(-LEAP_MAX_DAYS)
      .max(LEAP_MAX_DAYS)
      .refine((days) => days !== 0, "A leap rule adds or removes at least one day"),
    every: z.number().int().min(1).max(LEAP_MAX_EVERY),
    offset: z.number().int().min(0)
  })
  // Only once `every` is valid, to report one problem at a time
  .refine((rule) => rule.every < 1 || rule.offset < rule.every, {
    message: "The first year is within the rule's cycle",
    path: ["offset"]
  })

/** Whether `rule` applies in `year` (negative years included) */
export function leapRuleAppliesIn(rule: Pick<LeapRule, "every" | "offset">, year: number): boolean {
  return (((year - rule.offset) % rule.every) + rule.every) % rule.every === 0
}

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a
}

/** Years after which a set of rules applies the same way again */
export function leapCycle(rules: Pick<LeapRule, "every">[]): number {
  return rules.reduce((cycle, rule) => (cycle / gcd(cycle, rule.every)) * rule.every, 1)
}

/**
 * Shortest and longest a month of `days` days gets over the years, with its leap `rules`.
 * Exact when the rules' cycle is at most `LEAP_CYCLE_LIMIT` years; past that, the bounds may be
 * wider than reality (never narrower).
 */
export function monthLengthBounds(
  days: number,
  rules: Pick<LeapRule, "days" | "every" | "offset">[]
): [number, number] {
  const cycle = leapCycle(rules)

  if (cycle > LEAP_CYCLE_LIMIT) {
    const removed = rules.reduce((acc, rule) => acc + Math.min(0, rule.days), 0)
    const added = rules.reduce((acc, rule) => acc + Math.max(0, rule.days), 0)
    return [days + removed, days + added]
  }

  // Some lengths may never happen (rules for odd and even years): start from the first year's
  let shortest = Infinity
  let longest = -Infinity
  for (let year = 0; year < cycle; year++) {
    let length = days
    for (const rule of rules) {
      if (leapRuleAppliesIn(rule, year)) length += rule.days
    }
    shortest = Math.min(shortest, length)
    longest = Math.max(longest, length)
  }
  return [shortest, longest]
}

/**
 * The most days each month gets over the years with its leap `rules`, in calendar order (see
 * `monthLengthBounds`)
 */
export function longestMonthDays(
  sortedMonths: Pick<CalendarMonth, "days">[],
  rules: Pick<LeapRule, "month" | "days" | "every" | "offset">[]
): number[] {
  return sortedMonths.map((month, index) => {
    const monthRules = rules.filter((rule) => rule.month === index)
    return monthRules.length ? monthLengthBounds(month.days, monthRules)[1] : month.days
  })
}

/** A problem with a calendar's leap rules, against its months (in calendar order) */
export type LeapRuleIssue =
  /** `rule` (index in the rules) points to a month the calendar does not have */
  | { code: "unknown_month"; rule: number }
  /** In some years, `month` would have fewer than 1 day (0 for extra days) */
  | { code: "month_too_short"; month: number }

/**
 * Checks leap rules against the months they change: each rule's month must exist, and no year
 * may leave a regular month without days or a block of extra days below 0.
 */
export function leapRuleIssues(
  sortedMonths: Pick<CalendarMonth, "days" | "kind">[],
  rules: LeapRule[]
): LeapRuleIssue[] {
  const issues: LeapRuleIssue[] = []

  rules.forEach((rule, index) => {
    if (!sortedMonths[rule.month]) issues.push({ code: "unknown_month", rule: index })
  })

  sortedMonths.forEach((month, index) => {
    const monthRules = rules.filter((rule) => rule.month === index)
    if (!monthRules.length) return

    const [shortest] = monthLengthBounds(month.days, monthRules)
    if (shortest < (isRegularMonth(month) ? 1 : 0)) {
      issues.push({ code: "month_too_short", month: index })
    }
  })

  return issues
}

/**
 * Leap rules once months move: each rule follows its month to the index `newIndexOf` gives,
 * and goes with it when the month is deleted (no index).
 */
export function moveLeapRules(
  rules: LeapRule[],
  newIndexOf: (oldIndex: number) => number | undefined
): LeapRule[] {
  return rules.flatMap((rule) => {
    const month = newIndexOf(rule.month)
    return month === undefined ? [] : [{ ...rule, month }]
  })
}
