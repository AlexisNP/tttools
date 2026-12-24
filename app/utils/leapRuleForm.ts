import { toRaw } from "vue"
import {
  MONTHS_MAX,
  isRegularMonth,
  isValidMonthLength,
  type CalendarMonth
} from "@@/models/CalendarMonth"
import {
  LEAP_MAX_DAYS,
  LEAP_MAX_EVERY,
  LEAP_MAX_RULES,
  leapRuleIssues,
  type LeapRule
} from "@@/models/LeapRule"

/**
 * A leap rule as the calendar forms edit it. It points to its month object rather than an
 * index, so it follows the month when months are moved, and goes when the month is removed.
 * `year` is any year the rule applies to, as the GM typed it; the rule's offset follows from it.
 */
export interface FormLeapRule {
  month: CalendarMonth
  days: number
  every: number
  year: number
}

/** `n` modulo `m`, between 0 and m - 1 even for negative `n` */
const positiveModulo = (n: number, m: number) => ((n % m) + m) % m

const sameMonth = (a: CalendarMonth, b: CalendarMonth) => toRaw(a) === toRaw(b)

/** Stored rules (months by index in `months`, in calendar order) as the forms edit them */
export function toFormLeapRules(rules: LeapRule[], months: CalendarMonth[]): FormLeapRule[] {
  return rules.flatMap((rule) => {
    const month = months[rule.month]
    return month ? [{ month, days: rule.days, every: rule.every, year: rule.offset }] : []
  })
}

/** The forms' rules as stored: months by index in `months` (in calendar order) */
export function toLeapRules(rules: FormLeapRule[], months: CalendarMonth[]): LeapRule[] {
  return rules.flatMap((rule) => {
    const month = months.findIndex((m) => sameMonth(m, rule.month))
    const days = Number(rule.days)
    const every = Number(rule.every)
    if (month < 0) return []
    const offset = every >= 1 ? positiveModulo(Number(rule.year) || 0, every) : 0
    return [{ month, days, every, offset }]
  })
}

/** Index of a rule's month in `months` (-1 once the month is removed) */
export function leapRuleMonthIndex(rule: FormLeapRule, months: CalendarMonth[]): number {
  return months.findIndex((m) => sameMonth(m, rule.month))
}

/** A rule's numbers that are out of range (they are typed in freely) */
export function invalidLeapRuleFields(rule: FormLeapRule): ("days" | "every" | "year")[] {
  const days = Number(rule.days)
  const every = Number(rule.every)
  const fields: ("days" | "every" | "year")[] = []
  if (!Number.isInteger(days) || days === 0 || Math.abs(days) > LEAP_MAX_DAYS) fields.push("days")
  if (!Number.isInteger(every) || every < 1 || every > LEAP_MAX_EVERY) fields.push("every")
  if (!Number.isInteger(Number(rule.year))) fields.push("year")
  return fields
}

/** Whether a rule's numbers are in range */
export function isValidFormLeapRule(rule: FormLeapRule): boolean {
  return invalidLeapRuleFields(rule).length === 0
}

/**
 * Whether the forms' months can be saved: at least one, one of them a regular month, each of a
 * length that suits its kind, and no more than a calendar can have
 */
export function areValidFormMonths(months: CalendarMonth[]): boolean {
  return (
    months.length <= MONTHS_MAX && months.some(isRegularMonth) && months.every(isValidMonthLength)
  )
}

/** Whether the forms' leap rules can be saved, against the forms' months */
export function areValidFormLeapRules(rules: FormLeapRule[], months: CalendarMonth[]): boolean {
  if (rules.length > LEAP_MAX_RULES || !rules.every(isValidFormLeapRule)) return false
  return leapRuleIssues(months, toLeapRules(rules, months)).length === 0
}
