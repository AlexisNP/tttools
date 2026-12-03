import type { SupabaseClient } from "@supabase/supabase-js"
import { inCalendarOrder, isRegularMonth, type CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import { leapRuleIssues, longestMonthDays, moveLeapRules, type LeapRule } from "@@/models/LeapRule"
import {
  moveSeasons,
  seasonIssues,
  sortSeasons,
  type Season,
  type SeasonIssue
} from "@@/models/Season"

/** Columns of a month as the app reads it (`CalendarMonth`), for Supabase selects */
export const MONTH_FIELDS = `
  id,
  name,
  days,
  position,
  kind,
  inWeek:in_week
`

/** A month as sent in a request: an id for an existing month, a position to order them by */
export type MonthInput = Pick<CalendarMonth, "name" | "days" | "kind" | "inWeek"> & {
  id?: number | null
  position?: number | null
}

/** A month's columns in calendar_months (without its calendar and position) */
export function toMonthRow(month: MonthInput) {
  return {
    name: month.name,
    days: month.days,
    kind: month.kind ?? "month",
    in_week: month.inWeek ?? true
  }
}

/** One problem with a request, in the shape of schema errors */
interface RequestIssue {
  path: PropertyKey[]
  code: string
  message: string
}

/** A validation error (401, `data.errors[]` with `path` and `code`), like schema errors */
export function validationError(errors: RequestIssue[]) {
  return createError({
    cause: "Utilisateur",
    fatal: false,
    statusCode: 401,
    statusMessage: "Validation Error",
    message: "Les mois, les jours bissextiles ou les saisons du calendrier ne sont pas valides.",
    data: { errors }
  })
}

function unknownError() {
  return createError({
    cause: "Serveur",
    status: 500,
    fatal: false,
    message: "Une erreur inconnue est survenue."
  })
}

const SEASON_ISSUE_MESSAGES: Record<SeasonIssue["code"], string> = {
  unknown_month: "Une saison commence dans un mois que le calendrier n'a pas.",
  day_out_of_month: "Une saison commence un jour que son mois n'a pas.",
  same_day: "Deux saisons commencent le même jour."
}

/**
 * Problems with months, leap rules and seasons together (each month is checked by its schema)
 */
export function calendarMonthsIssues(
  sortedMonths: MonthInput[],
  leapRules: LeapRule[],
  seasons: Season[] = []
) {
  const issues: RequestIssue[] = []

  if (!sortedMonths.some(isRegularMonth)) {
    issues.push({
      path: ["months"],
      code: "no_regular_month",
      message: "Un calendrier a au moins un mois normal."
    })
  }
  for (const issue of leapRuleIssues(sortedMonths, leapRules)) {
    issues.push(
      issue.code === "unknown_month"
        ? {
            path: ["leapRules", issue.rule, "month"],
            code: issue.code,
            message: "Une règle bissextile porte sur un mois que le calendrier n'a pas."
          }
        : {
            path: ["leapRules"],
            code: issue.code,
            message: "Les règles bissextiles rendent un mois trop court certaines années."
          }
    )
  }
  for (const issue of seasonIssues(longestMonthDays(sortedMonths, leapRules), seasons)) {
    issues.push({
      path: ["seasons", issue.season, issue.code === "unknown_month" ? "month" : "day"],
      code: issue.code,
      message: SEASON_ISSUE_MESSAGES[issue.code]
    })
  }
  return issues
}

/**
 * A calendar's months (id and position, in calendar order), leap rules and seasons, as stored
 */
export async function storedCalendarMonths(client: SupabaseClient, calendarId: number) {
  const { data, error } = await client
    .from("calendars")
    .select(`leapRules:leap_rules, seasons, months:calendar_months (${MONTH_FIELDS})`)
    .eq("id", calendarId)
    .maybeSingle<{ leapRules: LeapRule[]; seasons: Season[]; months: CalendarMonth[] }>()

  if (error) throw unknownError()
  // Not visible: writes would be refused anyway, which answers 500
  if (!data) throw unknownError()

  const months = data.months.toSorted(
    (a, b) => a.position - b.position || (a.id ?? 0) - (b.id ?? 0)
  )
  return { months, leapRules: data.leapRules, seasons: data.seasons }
}

/** What else a months update may replace (see `saveCalendarMonths`) */
export interface CalendarMonthsChanges {
  leapRules?: LeapRule[]
  seasons?: Season[]
  today?: RPGDate | null
}

/**
 * Replaces a calendar's months with `months` (ordered by position, else as listed): months with
 * an id are kept, others added, missing ones deleted, and event dates follow their month when
 * months move (see `update_calendar_months`). Leap rules, seasons and `today`, when given, are
 * in the new month order. Without them:
 * - the calendar's leap rules follow their months, and go with a deleted month;
 * - its seasons follow their first month, else start with their next month left (see
 *   `moveSeasons`);
 * - today follows its month.
 *
 * Throws a validation error when the months, rules and seasons do not fit together, or when a
 * deleted month still has events, or today (without a new today).
 */
export async function saveCalendarMonths(
  client: SupabaseClient,
  calendarId: number,
  months: MonthInput[],
  { leapRules, seasons, today }: CalendarMonthsChanges = {}
) {
  const sortedMonths = inCalendarOrder(months)
  let rules = leapRules
  let newSeasons = seasons && sortSeasons(seasons)

  if (!rules || !newSeasons) {
    const stored = await storedCalendarMonths(client, calendarId)
    const newIndexById = new Map(sortedMonths.map((month, index) => [month.id, index]))
    const newIndexOf = (oldIndex: number) => newIndexById.get(stored.months[oldIndex]?.id)

    rules ??= moveLeapRules(stored.leapRules, newIndexOf)
    newSeasons ??= moveSeasons(stored.seasons, newIndexOf, stored.months.length)
  }

  const issues = calendarMonthsIssues(sortedMonths, rules, newSeasons)
  if (issues.length) throw validationError(issues)

  const { error } = await client.rpc("update_calendar_months", {
    target_calendar: calendarId,
    new_months: sortedMonths.map((month) => ({ id: month.id ?? null, ...toMonthRow(month) })),
    new_leap_rules: rules,
    new_today: today ?? null,
    new_seasons: newSeasons
  })

  if (error?.message === "month_has_events") {
    throw validationError([
      {
        path: ["months"],
        code: "month_has_events",
        message: "Un mois supprimé contient encore des évènements."
      }
    ])
  }
  if (error?.message === "month_has_today") {
    throw validationError([
      {
        path: ["months"],
        code: "month_has_today",
        message: "Le mois supprimé contient la date du jour du calendrier."
      }
    ])
  }
  if (error?.message === "unknown_month") {
    throw validationError([
      {
        path: ["months"],
        code: "unknown_month",
        message: "Un mois n'appartient pas à ce calendrier, ou apparaît deux fois."
      }
    ])
  }
  if (error) throw unknownError()
}
