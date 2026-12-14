import { toRaw } from "vue"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGColor } from "@@/models/Color"
import { longestMonthDays, type LeapRule } from "@@/models/LeapRule"
import {
  SEASON_MAX,
  seasonIssues,
  seasonMonths,
  seasonSchema,
  sortSeasons,
  type Season,
  type SeasonIssue,
  type SeasonStart
} from "@@/models/Season"

/**
 * A season as the calendar forms edit it. It points to its first month object rather than an
 * index, so it follows the month when months are moved (see `followRemovedMonths` for removed
 * ones).
 */
export interface FormSeason {
  name: string
  month: CalendarMonth
  /** Day of `month` the season starts on; none (or 1) for the first */
  day?: number
  color?: RPGColor
}

/** A season's colour, left out when it has none (rather than sent as undefined or null) */
const withColor = (color: RPGColor | undefined) => (color ? { color } : {})
/** A season's start day, left out for the first day of its month */
const withDay = (day: number | undefined) => (day && day > 1 ? { day } : {})

const sameMonth = (a: CalendarMonth, b: CalendarMonth) => toRaw(a) === toRaw(b)

/** Index of a season's first month in `months` (-1 once the month is removed) */
export function seasonMonthIndex(season: FormSeason, months: CalendarMonth[]): number {
  return months.findIndex((month) => sameMonth(month, season.month))
}

/** Stored seasons (months by index in `months`, in calendar order) as the forms edit them */
export function toFormSeasons(seasons: Season[], months: CalendarMonth[]): FormSeason[] {
  return sortSeasons(seasons).flatMap((season) => {
    const month = months[season.month]
    return month
      ? [{ name: season.name, month, ...withDay(season.day), ...withColor(season.color) }]
      : []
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
      return month < 0
        ? []
        : [
            {
              name: season.name.trim(),
              month,
              ...withDay(season.day),
              ...withColor(season.color)
            }
          ]
    })
  )
}

/** Where a form season starts, with its month as an index in `months` (-1 once removed) */
export function formSeasonStart(
  season: FormSeason,
  months: CalendarMonth[]
): Required<SeasonStart> {
  return { month: seasonMonthIndex(season, months), day: season.day ?? 1 }
}

/**
 * Seasons once months are removed from `oldMonths`, leaving `newMonths`: a season whose first
 * month is gone starts on day 1 of its next month left instead, and goes when none of its
 * months are left (as the API does, see `moveSeasons`). The seasons keep their order.
 */
export function followRemovedMonths(
  seasons: FormSeason[],
  oldMonths: CalendarMonth[],
  newMonths: CalendarMonth[]
): FormSeason[] {
  const isLeft = (month: CalendarMonth) => newMonths.some((m) => sameMonth(m, month))
  const starts = seasons.map((season) => formSeasonStart(season, oldMonths))

  return seasons.flatMap((season, index) => {
    if (isLeft(season.month)) return [season]

    const next = seasonMonths(starts[index]!, starts, oldMonths.length)
      .map((oldIndex) => oldMonths[oldIndex]!)
      .find(isLeft)
    if (!next) return []
    // Day 1 of that month: the start day goes
    const moved: FormSeason = { ...season, month: next }
    delete moved.day
    return [moved]
  })
}

/** Whether a season's name can be saved: not blank, at most SEASON_NAME_MAX characters */
export function isValidFormSeason(season: FormSeason): boolean {
  return seasonSchema.shape.name.safeParse(season.name).success
}

/**
 * Problems with where the forms' seasons start (see `seasonIssues`): a removed month, a day
 * the month never has (`leapRules` included, months by index), two seasons on one day
 */
export function formSeasonIssues(
  seasons: FormSeason[],
  months: CalendarMonth[],
  leapRules: LeapRule[] = []
): SeasonIssue[] {
  const starts = seasons.map((season) => {
    const start = formSeasonStart(season, months)
    // A removed month: one past the last, which seasonIssues reports as unknown
    return start.month < 0 ? { ...start, month: months.length } : start
  })
  return seasonIssues(longestMonthDays(months, leapRules), starts)
}

/**
 * Whether the forms' seasons can be saved, against the forms' months and leap rules (by index):
 * named, at most 12, each on a day its month has, one per day
 */
export function areValidFormSeasons(
  seasons: FormSeason[],
  months: CalendarMonth[],
  leapRules: LeapRule[] = []
): boolean {
  if (seasons.length > SEASON_MAX || !seasons.every(isValidFormSeason)) return false
  return formSeasonIssues(seasons, months, leapRules).length === 0
}

/**
 * Where a new season starts: day 1 of the first month no season starts on, else the first
 * day of a month that is free (none when every day is taken)
 */
export function firstFreeStart(
  seasons: FormSeason[],
  months: CalendarMonth[]
): { month: CalendarMonth; day?: number } | undefined {
  const taken = new Set(
    seasons.map((season) => {
      const start = formSeasonStart(season, months)
      return `${start.month}/${start.day}`
    })
  )
  const free = (month: number, day: number) => !taken.has(`${month}/${day}`)

  const firstDay = months.findIndex((_, index) => free(index, 1))
  if (firstDay >= 0) return { month: months[firstDay]! }

  for (const [index, month] of months.entries()) {
    for (let day = 2; day <= month.days; day++) {
      if (free(index, day)) return { month, day }
    }
  }
  return undefined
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
