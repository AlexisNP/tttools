import { toRaw } from "vue"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGColor } from "@@/models/Color"
import {
  SEASON_MAX,
  seasonIssues,
  seasonMonths,
  seasonSchema,
  sortSeasons,
  type Season
} from "@@/models/Season"

/**
 * A season as the calendar forms edit it. It points to its first month object rather than an
 * index, so it follows the month when months are moved (see `followRemovedMonths` for removed
 * ones).
 */
export interface FormSeason {
  name: string
  month: CalendarMonth
  color?: RPGColor
}

/** A season's colour, left out when it has none (rather than sent as undefined or null) */
const withColor = (color: RPGColor | undefined) => (color ? { color } : {})

const sameMonth = (a: CalendarMonth, b: CalendarMonth) => toRaw(a) === toRaw(b)

/** Index of a season's first month in `months` (-1 once the month is removed) */
export function seasonMonthIndex(season: FormSeason, months: CalendarMonth[]): number {
  return months.findIndex((month) => sameMonth(month, season.month))
}

/** Stored seasons (months by index in `months`, in calendar order) as the forms edit them */
export function toFormSeasons(seasons: Season[], months: CalendarMonth[]): FormSeason[] {
  return sortSeasons(seasons).flatMap((season) => {
    const month = months[season.month]
    return month ? [{ name: season.name, month, ...withColor(season.color) }] : []
  })
}

/**
 * The forms' seasons as stored: months by index in `months` (in calendar order), trimmed
 * names, in the order they start
 */
export function toSeasons(seasons: FormSeason[], months: CalendarMonth[]): Season[] {
  return sortSeasons(
    seasons.flatMap((season) => {
      const month = seasonMonthIndex(season, months)
      return month < 0 ? [] : [{ name: season.name.trim(), month, ...withColor(season.color) }]
    })
  )
}

/**
 * Seasons once months are removed from `oldMonths`, leaving `newMonths`: a season whose first
 * month is gone starts with its next month left instead, and goes when none of its months are
 * left (as the API does, see `moveSeasons`). The seasons keep their order.
 */
export function followRemovedMonths(
  seasons: FormSeason[],
  oldMonths: CalendarMonth[],
  newMonths: CalendarMonth[]
): FormSeason[] {
  const isLeft = (month: CalendarMonth) => newMonths.some((m) => sameMonth(m, month))
  const starts = seasons.map((season) => ({ month: seasonMonthIndex(season, oldMonths) }))

  return seasons.flatMap((season, index) => {
    if (isLeft(season.month)) return [season]

    const next = seasonMonths(starts[index]!, starts, oldMonths.length)
      .map((oldIndex) => oldMonths[oldIndex]!)
      .find(isLeft)
    return next ? [{ ...season, month: next }] : []
  })
}

/** Whether a season's name can be saved: not blank, at most 64 characters */
export function isValidFormSeason(season: FormSeason): boolean {
  return seasonSchema.shape.name.safeParse(season.name).success
}

/** Whether the forms' seasons can be saved, against the forms' months: one per start day */
export function areValidFormSeasons(seasons: FormSeason[], months: CalendarMonth[]): boolean {
  if (seasons.length > SEASON_MAX || !seasons.every(isValidFormSeason)) return false
  if (seasons.some((season) => seasonMonthIndex(season, months) < 0)) return false
  const starts = seasons.map((season) => ({ month: seasonMonthIndex(season, months) }))
  const monthDays = months.map((month) => month.days)
  return seasonIssues(monthDays, starts).length === 0
}

/** Colours new seasons get in turn: distinct, and readable as seasons (spring, summer…) */
export const SEASON_COLORS: RPGColor[] = [
  "emerald",
  "amber",
  "orange",
  "sky",
  "rose",
  "violet",
  "lime",
  "cyan",
  "yellow",
  "pink",
  "indigo",
  "teal"
]

/** The first of `SEASON_COLORS` no season uses yet (back to the first once all are used) */
export function nextSeasonColor(seasons: Pick<FormSeason, "color">[]): RPGColor {
  const used = new Set(seasons.map((season) => season.color))
  return SEASON_COLORS.find((color) => !used.has(color)) ?? SEASON_COLORS[0]!
}
