import { z } from "zod"
import type { CalendarMonth } from "./CalendarMonth"
import { YEAR_MAX, type RPGDate } from "./Date"
import { leapRuleAppliesIn, type LeapRule } from "./LeapRule"

/**
 * An era is a stretch of a calendar's history with a name and an acronym ("210 AL"). Dates
 * keep their plain year (the year count without eras): eras only change how years are shown,
 * and an era ending its year early removes the days after its end that year.
 *
 * Outside every era, dates show their plain year without an acronym. Eras never overlap; only
 * the last one may go on without an end.
 */
export interface Era {
  name: string
  acronym: string
  /** First day of the era */
  start: RPGDate
  /** Last day of the era, included; none for the last era, still going on */
  end?: RPGDate
  /**
   * Whether the era counts its years from 1, its first (and partial) year being year 1. Else
   * it carries on the count of the day before its start: the previous era's, when it ends the
   * day before, else the plain year.
   */
  resetYears: boolean
  /**
   * Whether the era's end also ends its year: the rest of that year never happens (no dates,
   * no weekdays), and the next day is the first day of the next year. Needs an end.
   */
  endsYear: boolean
}

export const ERA_MAX = 50
export const ERA_NAME_MAX = 64
export const ERA_ACRONYM_MAX = 8

const eraDateSchema = z.object({
  day: z.number().int().min(1),
  month: z.number().int().min(0),
  year: z.number().int().min(-YEAR_MAX).max(YEAR_MAX)
})

export const eraSchema = z.object({
  name: z.string().trim().min(1).max(ERA_NAME_MAX),
  acronym: z.string().trim().min(1).max(ERA_ACRONYM_MAX),
  start: eraDateSchema,
  end: eraDateSchema.optional(),
  resetYears: z.boolean().default(false),
  endsYear: z.boolean().default(false)
})

/**
 * What eras need to know about a calendar: how many months it has, and their lengths each
 * year, leap days included and days removed by eras left in (see `eraCalendar`)
 */
export interface EraCalendar {
  monthCount: number
  /** Days in `month` (index in calendar order) in `year`; 0 for a month the calendar lacks */
  monthDays(month: number, year: number): number
}

/** The `EraCalendar` of months in calendar order and their leap rules */
export function eraCalendar(
  sortedMonths: Pick<CalendarMonth, "days">[],
  leapRules: Pick<LeapRule, "month" | "days" | "every" | "offset">[] = []
): EraCalendar {
  return {
    monthCount: sortedMonths.length,
    monthDays: (month, year) => {
      const base = sortedMonths[month]?.days
      if (base === undefined) return 0
      // Number(): form inputs can hand over numeric strings
      return leapRules.reduce(
        (acc, rule) =>
          acc + (rule.month === month && leapRuleAppliesIn(rule, year) ? rule.days : 0),
        Number(base) || 0
      )
    }
  }
}

/** Orders two dates (negative when `a` comes first), by year, month, then day */
export function compareEraDates(a: RPGDate, b: RPGDate): number {
  // Number(): form inputs can hand over numeric strings
  return (
    Number(a.year) - Number(b.year) ||
    Number(a.month) - Number(b.month) ||
    Number(a.day) - Number(b.day)
  )
}

/** Eras in the order they start */
export function sortEras<T extends Pick<Era, "start">>(eras: T[]): T[] {
  return eras.toSorted((a, b) => compareEraDates(a.start, b.start))
}

/**
 * Whether `date` is one of the days an era ending its year early removes: after the era's
 * end, in the same year
 */
export function isRemovedDay(date: RPGDate, eras: Pick<Era, "end" | "endsYear">[]): boolean {
  return eras.some(
    (era) =>
      era.endsYear &&
      era.end !== undefined &&
      Number(date.year) === Number(era.end.year) &&
      compareEraDates(date, era.end) > 0
  )
}

/** The first day of the first month from `month` of `year` on that has days that year */
function firstDayFrom(month: number, year: number, calendar: EraCalendar): RPGDate | undefined {
  // Every month may be empty in broken data: give up after going round twice
  for (let tries = 0; tries < 2 * calendar.monthCount; tries++) {
    if (month >= calendar.monthCount) {
      month = 0
      year++
    }
    if (calendar.monthDays(month, year) > 0) return { day: 1, month, year }
    month++
  }
  return undefined
}

/**
 * The day after an era's last day: the next day, or with `endsYear` the first day of the next
 * year. Days removed by other eras are not looked at.
 */
export function dayAfterEra(
  end: RPGDate,
  endsYear: boolean,
  calendar: EraCalendar
): RPGDate | undefined {
  const day = Number(end.day)
  const month = Number(end.month)
  const year = Number(end.year)

  if (endsYear) return firstDayFrom(0, year + 1, calendar)
  if (day < calendar.monthDays(month, year)) return { day: day + 1, month, year }
  return firstDayFrom(month + 1, year, calendar)
}

/** An era with what showing its years takes */
export interface EraSpan<T extends Era = Era> {
  era: T
  /** The era's index in the list it came from */
  index: number
  /** The era's year count is behind the plain year by `offset`: era year = plain year - offset */
  offset: number
}

/**
 * Eras in the order they start, with their year counts. An era resetting the count makes its
 * first year 1; else it carries on the previous era's count when that era ends the day before
 * (or ends its year, and this era starts the next year's first day), and the plain year after
 * a gap or when first.
 */
export function eraSpans<T extends Era>(eras: T[], calendar: EraCalendar): EraSpan<T>[] {
  const spans = sortEras(eras.map((era, index) => ({ era, index, start: era.start })))
  const result: EraSpan<T>[] = []

  for (const { era, index } of spans) {
    const previous = result.at(-1)
    let offset = 0

    if (era.resetYears) {
      offset = Number(era.start.year) - 1
    } else if (previous?.era.end) {
      const after = dayAfterEra(previous.era.end, previous.era.endsYear, calendar)
      if (after && compareEraDates(after, era.start) === 0) offset = previous.offset
    }
    result.push({ era, index, offset })
  }
  return result
}

/** The era `date` falls in, if any (eras are expected not to overlap) */
export function eraOf<T extends Era>(date: RPGDate, spans: EraSpan<T>[]): EraSpan<T> | undefined {
  return spans.findLast(
    ({ era }) =>
      compareEraDates(era.start, date) <= 0 && (!era.end || compareEraDates(date, era.end) <= 0)
  )
}

/** A date's year as shown: in its era's count, or the plain year outside every era */
export interface EraYear<T extends Era = Era> {
  year: number
  span?: EraSpan<T>
}

/** `date`'s year in its era's count (see `eraSpans`) */
export function eraYear<T extends Era>(date: RPGDate, spans: EraSpan<T>[]): EraYear<T> {
  const span = eraOf(date, spans)
  return { year: Number(date.year) - (span?.offset ?? 0), span }
}

/** The plain year of year `year` of an era's count (of the plain count, without an era) */
export function plainYear(year: number, span?: Pick<EraSpan, "offset">): number {
  return Number(year) + (span?.offset ?? 0)
}

/** A problem with a calendar's eras, against its months */
export interface EraIssue {
  code:
    /** The date's month is not one of the calendar's */
    | "unknown_month"
    /** The date's month does not have that day that year */
    | "day_out_of_month"
    /** The era ends before it starts */
    | "end_before_start"
    /** The era starts before an earlier one ends */
    | "overlap"
    /** The era goes on without an end, but another one starts after it */
    | "missing_end"
    /** The era ends its year early, but has no end */
    | "ends_year_without_end"
    /** The era starts on a day an era ending its year early removes */
    | "in_removed_days"
    /** The era has the same acronym as an earlier one (ignoring case and spaces around) */
    | "same_acronym"
  /** Index of the era in the eras */
  era: number
  field: "start" | "end" | "acronym" | "endsYear"
}

/**
 * Checks eras against a calendar: their dates exist (in their year, leap days included), each
 * ends on or after its start, they do not overlap, only the last goes on without an end, and
 * none starts on a day removed by an era ending its year early. Acronyms are distinct, to
 * tell eras apart. One issue at most per era and field.
 */
export function eraIssues<T extends Era>(eras: T[], calendar: EraCalendar): EraIssue[] {
  const issues: EraIssue[] = []
  const flagged = new Set<string>()
  const add = (code: EraIssue["code"], era: number, field: EraIssue["field"]) => {
    const key = `${era}/${field}`
    if (flagged.has(key)) return
    flagged.add(key)
    issues.push({ code, era, field })
  }

  const exists = (date: RPGDate, era: number, field: "start" | "end") => {
    const month = Number(date.month)
    if (!Number.isInteger(month) || month < 0 || month >= calendar.monthCount) {
      add("unknown_month", era, field)
      return false
    }
    if (Number(date.day) < 1 || Number(date.day) > calendar.monthDays(month, Number(date.year))) {
      add("day_out_of_month", era, field)
      return false
    }
    return true
  }

  const acronyms = new Set<string>()
  eras.forEach((era, index) => {
    const startExists = exists(era.start, index, "start")
    const endExists = era.end ? exists(era.end, index, "end") : false

    if (startExists && endExists && compareEraDates(era.end!, era.start) < 0) {
      add("end_before_start", index, "end")
    }
    if (era.endsYear && !era.end) add("ends_year_without_end", index, "endsYear")
    if (startExists && isRemovedDay(era.start, eras)) add("in_removed_days", index, "start")

    const acronym = era.acronym.trim().toLowerCase()
    if (acronyms.has(acronym)) add("same_acronym", index, "acronym")
    acronyms.add(acronym)
  })

  // In start order: each era starts after the latest end so far. An era without an end before
  // others is reported once, as missing its end, rather than as overlapping all the next ones.
  const spans = sortEras(eras.map((era, index) => ({ era, index, start: era.start })))
  let reach: RPGDate | undefined
  let open = false
  spans.forEach(({ era, index }, rank) => {
    if (!open && reach && compareEraDates(era.start, reach) <= 0) add("overlap", index, "start")

    if (!era.end) {
      if (rank < spans.length - 1) add("missing_end", index, "end")
      open = true
    } else if (!reach || compareEraDates(era.end, reach) > 0) {
      reach = era.end
    }
  })

  return issues
}

/**
 * Eras once months move: their dates follow their months to the index `newIndexOf` gives.
 * Null when one of their months is deleted (no index): an era's dates are history, so the
 * month cannot go.
 */
export function moveEras<T extends Era>(
  eras: T[],
  newIndexOf: (oldIndex: number) => number | undefined
): T[] | null {
  const moved: T[] = []
  for (const era of eras) {
    const start = newIndexOf(Number(era.start.month))
    const end = era.end ? newIndexOf(Number(era.end.month)) : undefined
    if (start === undefined || (era.end && end === undefined)) return null

    moved.push({
      ...era,
      start: { ...era.start, month: start },
      ...(era.end ? { end: { ...era.end, month: end! } } : {})
    })
  }
  return moved
}
