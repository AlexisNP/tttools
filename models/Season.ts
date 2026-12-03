import { z } from "zod"
import { rpgColorSchema, type RPGColor } from "./Color"

/**
 * A season starts with a month and lasts until the next season starts, past the end of the
 * year if need be (a winter from the last month to the second). Every month is in exactly one
 * season once a calendar has seasons.
 */
export interface Season {
  name: string
  /** Index of the month the season starts with, in calendar order, like a date's `month` */
  month: number
  /** One of the app's colours; none (older seasons) shows the season without a colour */
  color?: RPGColor
}

export const SEASON_MAX = 12

export const seasonSchema = z.object({
  name: z.string().trim().min(1).max(64),
  month: z.number().int().min(0),
  color: rpgColorSchema.optional()
})

/** Seasons in the order they start in the year */
export function sortSeasons<T extends Pick<Season, "month">>(seasons: T[]): T[] {
  return seasons.toSorted((a, b) => a.month - b.month)
}

/**
 * The season `month` (index in calendar order) is in: the last one to start at or before it,
 * else the last of the year, which carries on into the next. None without seasons.
 */
export function seasonOf<T extends Pick<Season, "month">>(
  month: number,
  seasons: T[]
): T | undefined {
  const sorted = sortSeasons(seasons)
  return sorted.findLast((season) => season.month <= month) ?? sorted.at(-1)
}

/**
 * Indices of the months in `season`, from its first: up to the next season's start, past the
 * end of the year if need be. `monthCount` is the number of months in the calendar.
 */
export function seasonMonths(
  season: Pick<Season, "month">,
  seasons: Pick<Season, "month">[],
  monthCount: number
): number[] {
  if (season.month < 0 || season.month >= monthCount) return []

  const starts = new Set(seasons.map((other) => other.month))
  const months = [season.month]
  for (let offset = 1; offset < monthCount; offset++) {
    const month = (season.month + offset) % monthCount
    if (starts.has(month)) break
    months.push(month)
  }
  return months
}

/** A problem with a calendar's seasons, against its months */
export type SeasonIssue =
  /** `season` (index in the seasons) starts with a month the calendar does not have */
  | { code: "unknown_month"; season: number }
  /** `season` starts with the same month as an earlier one */
  | { code: "same_month"; season: number }

/** Checks seasons against a calendar of `monthCount` months: one season per start month */
export function seasonIssues(monthCount: number, seasons: Pick<Season, "month">[]): SeasonIssue[] {
  const issues: SeasonIssue[] = []
  const starts = new Set<number>()

  seasons.forEach((season, index) => {
    if (season.month >= monthCount) {
      issues.push({ code: "unknown_month", season: index })
    } else if (starts.has(season.month)) {
      issues.push({ code: "same_month", season: index })
    }
    starts.add(season.month)
  })

  return issues
}

/**
 * Seasons once months move: each season follows its first month to the index `newIndexOf`
 * gives. When that month is deleted, the season starts with its next month left instead, and
 * goes when none of its months are left: the months that stay keep their season.
 * `oldMonthCount` is the number of months before the move. Sorted by start month.
 */
export function moveSeasons<T extends Season>(
  seasons: T[],
  newIndexOf: (oldIndex: number) => number | undefined,
  oldMonthCount: number
): T[] {
  return sortSeasons(
    seasons.flatMap((season) => {
      for (const oldIndex of seasonMonths(season, seasons, oldMonthCount)) {
        const month = newIndexOf(oldIndex)
        if (month !== undefined) return [{ ...season, month }]
      }
      return []
    })
  )
}
