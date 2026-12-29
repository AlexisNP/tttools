import { z } from "zod"
import {
  CALENDAR_EVENTS_MAX,
  calendarEventInputIssues,
  calendarEventInputSchema,
  type CalendarEvent
} from "./CalendarEvent"
import {
  MONTHS_MAX,
  calendarMonthSchema,
  inCalendarOrder,
  isRegularMonth,
  type CalendarMonth
} from "./CalendarMonth"
import {
  LEAP_MAX_RULES,
  leapRuleIssues,
  leapRuleSchema,
  longestMonthDays,
  type LeapRule
} from "./LeapRule"
import { SEASON_MAX, seasonIssues, seasonSchema, type Season, type SeasonIssue } from "./Season"
import type { CalendarCharacter } from "./Characters"
import { dateSchema, type RPGDate } from "./Date"
import {
  ERA_MAX,
  eraCalendar,
  eraIssues,
  eraSchema,
  isRemovedDay,
  type Era,
  type EraIssue
} from "./Era"
import type { World } from "./World"
import type { Moderation } from "./Moderation"
import type { ContentState } from "./Entity"
import type { RPGColor } from "./Color"
import {
  CATEGORY_MAX,
  calendarCategorySchema,
  categoryIssues,
  type Category,
  type CategoryIssue
} from "./Category"
import { MOON_MAX, moonIssues, moonSchema, type Moon, type MoonIssue } from "./Moon"

export interface CalendarConfig {
  months: CalendarMonth[]
  today: RPGDate
  /**
   * Names of the days of the week, in order; the week is as long as the list. Empty (or
   * missing) means the calendar has no weeks. Weeks run on across months and years.
   */
  weekdays?: string[]
  /** Index in `weekdays` of the weekday that day 1 of the first month of year 0 falls on */
  weekStart?: number
  /** Days some years add to (or remove from) months; empty or missing: every year is the same */
  leapRules?: LeapRule[]
  /** Seasons, each from its first month to the next one's; empty or missing: no seasons */
  seasons?: Season[]
  /** Eras, in any order; empty or missing: plain years only */
  eras?: Era[]
}

/** Bounds of a week's length, when a calendar has weeks */
export const WEEK_MIN_DAYS = 2
export const WEEK_MAX_DAYS = 14

export const weekdayNameSchema = z.string().trim().min(1).max(64)

/**
 * Whether weekday names, as typed in the calendar forms, make valid weeks: none, or 2 to 14
 * non-blank names. The forms also want them distinct, to tell the weekdays apart (the API
 * does not mind).
 */
export function areValidWeekdays(weekdays: string[]): boolean {
  if (weekdays.length === 0) return true
  if (weekdays.length < WEEK_MIN_DAYS || weekdays.length > WEEK_MAX_DAYS) return false
  const names = weekdays.map((name) => name.trim())
  return names.every((name) => name.length > 0) && new Set(names).size === names.length
}

export interface Calendar extends CalendarConfig {
  id?: number
  shortId?: string
  name: string
  events: CalendarEvent[]
  categories: Category[]
  /** Moons, in the order they are shown; missing when the calendar was loaded without them */
  moons?: Moon[]
  characters?: CalendarCharacter[]
  mentionedCharacters?: CalendarCharacter[]
  eventNb?: Array<{ count: number }>
  state: ContentState
  color?: RPGColor
  world?: World
  moderation?: Moderation | null
  listed?: boolean
  listOnExplore?: boolean
  isMain?: boolean
  createdAt?: string
  updatedAt?: string
}

export const CALENDAR_NAME_MAX = 120

const SEASON_ISSUE_MESSAGES: Record<SeasonIssue["code"], string> = {
  unknown_month: "A season starts in a month the calendar does not have",
  day_out_of_month: "A season starts on a day its month does not have",
  same_day: "Two seasons start on the same day"
}

const ERA_ISSUE_MESSAGES: Record<EraIssue["code"], string> = {
  unknown_month: "An era date is in a month the calendar does not have",
  day_out_of_month: "An era date is on a day its month does not have that year",
  end_before_start: "An era ends before it starts",
  overlap: "Two eras overlap",
  missing_end: "Only the last era can go on without an end",
  ends_year_without_end: "An era ending its year early needs an end",
  in_removed_days: "An era starts on a day removed by an era ending its year early",
  same_acronym: "Two eras have the same acronym"
}

const CATEGORY_ISSUE_MESSAGES: Record<CategoryIssue["code"], string> = {
  same_name: "Two categories have the same name",
  same_id: "A category is sent twice"
}

const MOON_ISSUE_MESSAGES: Record<MoonIssue["code"], string> = {
  same_name: "Two moons have the same name"
}

/**
 * Weekdays and the start weekday are sent together or not at all (an update without them
 * keeps the calendar's weeks). No weekdays means no weeks, and the start weekday is then 0.
 *
 * A calendar has at least one regular month (besides any blocks of extra days). Leap rules
 * point to months by their index in calendar order; an update without them keeps the rules.
 * Seasons too: one per start day, on a day its month has (in leap years at least), and an
 * update without them keeps them.
 * Eras: their dates exist, they do not overlap, and today is not a day one of them removes; an
 * update without them keeps them.
 * Categories: distinct names (ignoring case) and ids; an update without them keeps them.
 * Moons: distinct names (ignoring case); an update without them keeps them.
 * Events: only a new calendar's are read (a template's sample events, an imported file's), each
 * in one of the categories sent, if any; their dates are checked by the API.
 */
export const postCalendarSchema = z
  .object({
    name: z.string().max(CALENDAR_NAME_MAX),
    today: dateSchema.optional().nullable(),
    color: z.string().optional().nullable(),
    months: z.array(calendarMonthSchema).min(1).max(MONTHS_MAX),
    weekdays: z.array(weekdayNameSchema).max(WEEK_MAX_DAYS).optional(),
    weekStart: z.number().int().min(0).optional(),
    leapRules: z.array(leapRuleSchema).max(LEAP_MAX_RULES).optional(),
    seasons: z.array(seasonSchema).max(SEASON_MAX).optional(),
    eras: z.array(eraSchema).max(ERA_MAX).optional(),
    categories: z.array(calendarCategorySchema).max(CATEGORY_MAX).optional(),
    moons: z.array(moonSchema).max(MOON_MAX).optional(),
    events: z.array(calendarEventInputSchema).max(CALENDAR_EVENTS_MAX).optional(),
    worldId: z.number().int(),
    state: z.string().optional().nullable().default("draft"),
    listOnExplore: z.boolean().optional()
  })
  .refine((calendar) => (calendar.weekdays === undefined) === (calendar.weekStart === undefined), {
    message: "Weekdays and the start weekday are sent together",
    path: ["weekStart"]
  })
  .refine((calendar) => !calendar.weekdays?.length || calendar.weekdays.length >= WEEK_MIN_DAYS, {
    message: `A week has no days or at least ${WEEK_MIN_DAYS}`,
    path: ["weekdays"]
  })
  .refine(
    (calendar) =>
      calendar.weekStart === undefined ||
      calendar.weekStart < Math.max(1, calendar.weekdays?.length ?? 0),
    {
      message: "The start weekday is one of the weekdays (0 without weeks)",
      path: ["weekStart"]
    }
  )
  .refine((calendar) => !calendar.months.length || calendar.months.some(isRegularMonth), {
    message: "A calendar has at least one regular month",
    path: ["months"]
  })
  .superRefine((calendar, context) => {
    if (!calendar.leapRules?.length) return

    for (const issue of leapRuleIssues(inCalendarOrder(calendar.months), calendar.leapRules)) {
      if (issue.code === "unknown_month") {
        context.addIssue({
          code: "custom",
          message: "A leap rule points to a month the calendar does not have",
          path: ["leapRules", issue.rule, "month"]
        })
      } else {
        context.addIssue({
          code: "custom",
          message: `Leap rules leave month ${issue.month} too short in some years`,
          path: ["leapRules"]
        })
      }
    }
  })
  .superRefine((calendar, context) => {
    if (!calendar.seasons?.length) return

    // An update without leap rules keeps the stored ones, which only the API knows: start days
    // are then checked there (`calendarMonthsIssues`)
    const longestMonths = calendar.leapRules
      ? longestMonthDays(inCalendarOrder(calendar.months), calendar.leapRules)
      : calendar.months.map(() => Infinity)

    for (const issue of seasonIssues(longestMonths, calendar.seasons)) {
      context.addIssue({
        code: "custom",
        message: SEASON_ISSUE_MESSAGES[issue.code],
        path: ["seasons", issue.season, issue.code === "unknown_month" ? "month" : "day"]
      })
    }
  })
  .superRefine((calendar, context) => {
    // Only eras of the right shape, to report one problem at a time
    if (!calendar.eras?.length) return
    if (!calendar.eras.every((era) => eraSchema.safeParse(era).success)) return

    // An update without leap rules keeps the stored ones, which only the API knows: days are
    // then checked there (`calendarMonthsIssues`)
    const months = inCalendarOrder(calendar.months)
    const calendarOfEras = calendar.leapRules
      ? eraCalendar(months, calendar.leapRules)
      : { monthCount: months.length, monthDays: () => Infinity }

    for (const issue of eraIssues(calendar.eras, calendarOfEras)) {
      context.addIssue({
        code: "custom",
        message: ERA_ISSUE_MESSAGES[issue.code],
        path: ["eras", issue.era, issue.field]
      })
    }
    if (calendar.today && isRemovedDay(calendar.today, calendar.eras)) {
      context.addIssue({
        code: "custom",
        message: "Today is on a day removed by an era ending its year early",
        path: ["today"]
      })
    }
  })
  .superRefine((calendar, context) => {
    for (const issue of categoryIssues(calendar.categories ?? [])) {
      context.addIssue({
        code: "custom",
        message: CATEGORY_ISSUE_MESSAGES[issue.code],
        path: ["categories", issue.category, issue.field]
      })
    }
  })
  .superRefine((calendar, context) => {
    for (const issue of moonIssues(calendar.moons ?? [])) {
      context.addIssue({
        code: "custom",
        message: MOON_ISSUE_MESSAGES[issue.code],
        path: ["moons", issue.moon, issue.field]
      })
    }
  })
  .superRefine((calendar, context) => {
    for (const issue of calendarEventInputIssues(
      calendar.events ?? [],
      calendar.categories?.length ?? 0
    )) {
      context.addIssue({
        code: "custom",
        message: "An event is in a category the calendar is not sent with",
        path: ["events", issue.event, issue.field]
      })
    }
  })
