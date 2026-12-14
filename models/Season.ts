import { z } from "zod"
import { rpgColorSchema, type RPGColor } from "./Color"
import type { RPGDate } from "./Date"

/**
 * A season starts on a day of a month and lasts until the next season starts, past the end of
 * the year if need be (a winter from the last month to the second). Every day is in exactly
 * one season once a calendar has seasons.
 */
export interface Season {
  name: string
  /** Index of the month the season starts in, in calendar order, like a date's `month` */
  month: number
  /**
   * Day of that month the season starts on (from 1); missing means 1. It may be a day only
   * leap years have: in other years the season starts the next day.
   */
  day?: number
  /** One of the app's colours; none (older seasons) shows the season without a colour */
  color?: RPGColor
}

/** Where a season starts: a month and, when not the first, a day of it */
export type SeasonStart = Pick<Season, "month" | "day">

export const SEASON_MAX = 12
export const SEASON_NAME_MAX = 64

export const seasonSchema = z.object({
  name: z.string().trim().min(1).max(SEASON_NAME_MAX),
  month: z.number().int().min(0),
  day: z.number().int().min(1).optional(),
  color: rpgColorSchema.optional()
})

/** The day a season starts on (1 when it has none) */
export function seasonDay(season: SeasonStart): number {
  return season.day ?? 1
}

/** Orders season starts, or a date and a start, in the year: by month, then day */
export function compareSeasonStarts(a: SeasonStart, b: SeasonStart): number {
  return a.month - b.month || seasonDay(a) - seasonDay(b)
}

/** Seasons in the order they start in the year */
export function sortSeasons<T extends SeasonStart>(seasons: T[]): T[] {
  return seasons.toSorted(compareSeasonStarts)
}

/**
 * The season `date` is in: the last one to start on or before its day and month, else the
 * last of the year, which carries on into the next. None without seasons.
 *
 * A season starting on a day the month lacks that year (29 February outside leap years) is
 * only reached the next day, as the day itself never comes.
 */
export function seasonOf<T extends SeasonStart>(
  date: Pick<RPGDate, "month" | "day">,
  seasons: T[]
): T | undefined {
  const sorted = sortSeasons(seasons)
  return sorted.findLast((season) => compareSeasonStarts(season, date) <= 0) ?? sorted.at(-1)
}

/** The season starting after `season` in the year, or the first one of the next year */
function nextSeason<T extends SeasonStart>(season: SeasonStart, seasons: T[]): T | undefined {
  const sorted = sortSeasons(seasons)
  return sorted.find((other) => compareSeasonStarts(other, season) > 0) ?? sorted[0]
}

/**
 * Indices of the months `season` has days in, from its first: up to the month the next
 * season starts in (included when that season starts after its first day), past the end of
 * the year if need be. `monthCount` is the number of months in the calendar.
 */
export function seasonMonths(
  season: SeasonStart,
  seasons: SeasonStart[],
  monthCount: number
): number[] {
  if (season.month < 0 || season.month >= monthCount) return []

  const next = nextSeason(season, seasons)
  // The next season starts later the same month: the season only has days there
  if (next && next.month === season.month && compareSeasonStarts(next, season) > 0) {
    return [season.month]
  }

  const months = [season.month]
  for (let offset = 1; offset < monthCount; offset++) {
    const month = (season.month + offset) % monthCount
    // Never reached when the season is alone, or the next one starts earlier in its month
    if (next && month === next.month) {
      if (seasonDay(next) > 1) months.push(month)
      break
    }
    months.push(month)
  }
  return months
}

/**
 * The last day of `season` in a year without leap days: the day before the next season
 * starts, past the end of the year if need be (the day before its own start when alone).
 * `monthDays` are the months' lengths, in calendar order; days only leap years have are left
 * out, and blocks of extra days without days skipped.
 */
export function seasonEnd(
  season: SeasonStart,
  seasons: SeasonStart[],
  monthDays: number[]
): Pick<RPGDate, "month" | "day"> | undefined {
  const next = nextSeason(season, seasons) ?? season
  const monthCount = monthDays.length
  if (next.month < 0 || next.month >= monthCount) return undefined

  // The day before the next start, in its month: shorter than that start day outside leap
  // years, the month then ends the season
  const dayBefore = Math.min(seasonDay(next) - 1, monthDays[next.month]!)
  if (dayBefore >= 1) return { month: next.month, day: dayBefore }

  // Else the last day of the month before it that has days
  for (let offset = 1; offset <= monthCount; offset++) {
    const month = (next.month - offset + monthCount) % monthCount
    const days = monthDays[month]!
    if (days > 0) return { month, day: days }
  }
  return undefined
}

/** A problem with a calendar's seasons, against its months */
export type SeasonIssue =
  /** `season` (index in the seasons) starts in a month the calendar does not have */
  | { code: "unknown_month"; season: number }
  /** `season` starts on a day its month never has, even in leap years */
  | { code: "day_out_of_month"; season: number }
  /** `season` starts on the same day as an earlier one */
  | { code: "same_day"; season: number }

/**
 * Checks seasons against a calendar's months: each starts on a day its month has, at least in
 * leap years, and no two on the same day. Day 1 is always allowed, so a season can start with
 * a block of extra days that only has days some years (or none yet). `longestMonths` are the most days each month gets,
 * leap days included, in calendar order (see `longestMonthDays` in LeapRule.ts).
 */
export function seasonIssues(longestMonths: number[], seasons: SeasonStart[]): SeasonIssue[] {
  const issues: SeasonIssue[] = []
  const starts = new Set<string>()

  seasons.forEach((season, index) => {
    const start = `${season.month}/${seasonDay(season)}`

    if (season.month >= longestMonths.length) {
      issues.push({ code: "unknown_month", season: index })
    } else if (seasonDay(season) > Math.max(1, longestMonths[season.month]!)) {
      issues.push({ code: "day_out_of_month", season: index })
    } else if (starts.has(start)) {
      issues.push({ code: "same_day", season: index })
    }
    starts.add(start)
  })

  return issues
}

/**
 * Seasons once months move: each season follows its first month to the index `newIndexOf`
 * gives, on the same day. When that month is deleted, the season starts on day 1 of its next
 * month left instead, and goes when none of its months are left: the days that stay keep
 * their season. `oldMonthCount` is the number of months before the move. Sorted by start.
 */
export function moveSeasons<T extends Season>(
  seasons: T[],
  newIndexOf: (oldIndex: number) => number | undefined,
  oldMonthCount: number
): T[] {
  return sortSeasons(
    seasons.flatMap((season) => {
      const [first, ...others] = seasonMonths(season, seasons, oldMonthCount)
      if (first === undefined) return []

      const month = newIndexOf(first)
      if (month !== undefined) return [{ ...season, month }]

      for (const oldIndex of others) {
        const month = newIndexOf(oldIndex)
        if (month !== undefined) return [{ ...withoutDay(season), month }]
      }
      return []
    })
  )
}

/** A season starting on its month's first day: the day is left out rather than set to 1 */
function withoutDay<T extends Season>(season: T): T {
  const moved = { ...season }
  delete moved.day
  return moved
}
