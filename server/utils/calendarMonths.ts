import type { SupabaseClient } from "@supabase/supabase-js"
import { inCalendarOrder, isRegularMonth, type CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import {
  eraCalendar,
  eraIssues,
  isRemovedDay,
  moveEras,
  sortEras,
  type Era,
  type EraIssue
} from "@@/models/Era"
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
export interface RequestIssue {
  path: PropertyKey[]
  code: string
  message: string
}

/** A validation error (401, `data.errors[]` with `path` and `code`), like schema errors */
export function validationError(
  errors: RequestIssue[],
  message = "Les mois, les jours bissextiles, les saisons ou les ères du calendrier ne sont pas valides."
) {
  return createError({
    cause: "Utilisateur",
    fatal: false,
    statusCode: 401,
    statusMessage: "Validation Error",
    message,
    data: { errors }
  })
}

export function unknownError() {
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

const ERA_ISSUE_MESSAGES: Record<EraIssue["code"], string> = {
  unknown_month: "Une ère commence ou finit dans un mois que le calendrier n'a pas.",
  day_out_of_month: "Une ère commence ou finit un jour que son mois n'a pas cette année-là.",
  end_before_start: "Une ère finit avant de commencer.",
  overlap: "Deux ères se chevauchent.",
  missing_end: "Seule la dernière ère peut ne pas avoir de fin.",
  ends_year_without_end: "Une ère qui termine son année plus tôt a besoin d'une fin.",
  in_removed_days: "Une ère commence un jour retiré par une ère qui termine son année plus tôt.",
  same_acronym: "Deux ères ont le même sigle."
}

/**
 * Problems with months, leap rules, seasons and eras together (each month is checked by its
 * schema), and with `today` when given: it may not fall on a day an era removes
 */
export function calendarMonthsIssues(
  sortedMonths: MonthInput[],
  leapRules: LeapRule[],
  seasons: Season[] = [],
  eras: Era[] = [],
  today?: RPGDate | null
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
  for (const issue of eraIssues(eras, eraCalendar(sortedMonths, leapRules))) {
    issues.push({
      path: ["eras", issue.era, issue.field],
      code: issue.code,
      message: ERA_ISSUE_MESSAGES[issue.code]
    })
  }
  if (today && isRemovedDay(today, eras)) {
    issues.push({
      path: ["today"],
      code: "today_removed",
      message: "La date du jour tombe un jour retiré par une ère qui termine son année plus tôt."
    })
  }
  return issues
}

/** What `storedCalendarMonths` reads */
interface StoredCalendarMonths {
  leapRules: LeapRule[]
  seasons: Season[]
  eras: Era[]
  today: RPGDate
  months: CalendarMonth[]
}

/**
 * A calendar's months (id and position, in calendar order), leap rules, seasons, eras and
 * today, as stored
 */
export async function storedCalendarMonths(client: SupabaseClient, calendarId: number) {
  const { data, error } = await client
    .from("calendars")
    .select(`leapRules:leap_rules, seasons, eras, today, months:calendar_months (${MONTH_FIELDS})`)
    .eq("id", calendarId)
    .maybeSingle<StoredCalendarMonths>()

  if (error) throw unknownError()
  // Not visible: writes would be refused anyway, which answers 500
  if (!data) throw unknownError()

  const months = data.months.toSorted(
    (a, b) => a.position - b.position || (a.id ?? 0) - (b.id ?? 0)
  )
  return { ...data, months }
}

/** What else a months update may replace (see `saveCalendarMonths`) */
export interface CalendarMonthsChanges {
  leapRules?: LeapRule[]
  seasons?: Season[]
  eras?: Era[]
  today?: RPGDate | null
}

/**
 * Replaces a calendar's months with `months` (ordered by position, else as listed): months with
 * an id are kept, others added, missing ones deleted, and event dates follow their month when
 * months move (see `update_calendar_months`). Leap rules, seasons, eras and `today`, when given,
 * are in the new month order. Without them:
 * - the calendar's leap rules follow their months, and go with a deleted month;
 * - its seasons follow their first month, else start with their next month left (see
 *   `moveSeasons`);
 * - its eras' dates follow their months, and a month one of them is in cannot be deleted;
 * - today follows its month.
 *
 * Throws a validation error when the months, rules, seasons and eras do not fit together, when
 * today falls on a day an era removes, or when a deleted month still has events, an era date, or
 * today (without a new today). Once saved, the calendar's events are marked orphaned, or no
 * longer, as their dates still exist or not (see `refreshOrphanedEvents`).
 */
export async function saveCalendarMonths(
  client: SupabaseClient,
  calendarId: number,
  months: MonthInput[],
  { leapRules, seasons, eras, today }: CalendarMonthsChanges = {}
) {
  const sortedMonths = inCalendarOrder(months)
  const stored = await storedCalendarMonths(client, calendarId)
  const newIndexById = new Map(sortedMonths.map((month, index) => [month.id, index]))
  const newIndexOf = (oldIndex: number) => newIndexById.get(stored.months[oldIndex]?.id)

  const rules = leapRules ?? moveLeapRules(stored.leapRules, newIndexOf)
  const newSeasons = sortSeasons(
    seasons ?? moveSeasons(stored.seasons, newIndexOf, stored.months.length)
  )
  const movedEras = eras ?? moveEras(stored.eras ?? [], newIndexOf)
  if (!movedEras) throw monthHasEraError()
  const newEras = sortEras(movedEras)

  // Today as it will be: the new one, else the stored one in the new month order
  const storedTodayMonth = newIndexOf(Number(stored.today?.month))
  const newToday =
    today ??
    (stored.today && storedTodayMonth !== undefined
      ? { ...stored.today, month: storedTodayMonth }
      : null)

  const issues = calendarMonthsIssues(sortedMonths, rules, newSeasons, newEras, newToday)
  if (issues.length) throw validationError(issues)

  const { error } = await client.rpc("update_calendar_months", {
    target_calendar: calendarId,
    new_months: sortedMonths.map((month) => ({ id: month.id ?? null, ...toMonthRow(month) })),
    new_leap_rules: rules,
    new_today: today ?? null,
    new_seasons: newSeasons,
    new_eras: newEras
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
  if (error?.message === "month_has_era") throw monthHasEraError()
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

  await refreshOrphanedEvents(client, calendarId)
}

function monthHasEraError() {
  return validationError([
    {
      path: ["months"],
      code: "month_has_era",
      message: "Un mois supprimé contient le début ou la fin d'une ère."
    }
  ])
}
