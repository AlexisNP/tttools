import type { SupabaseClient } from "@supabase/supabase-js"
import {
  MONTHS_MAX,
  inCalendarOrder,
  isRegularMonth,
  type CalendarMonth
} from "@@/models/CalendarMonth"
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
import { calendarFrame } from "#shared/utils/calendar"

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

/** The message of a refused change to a calendar's months, leap rules, seasons, eras or today */
export const CALENDAR_MONTHS_INVALID =
  "Les mois, les jours bissextiles, les saisons ou les ères du calendrier ne sont pas valides."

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

  if (sortedMonths.length > MONTHS_MAX) {
    issues.push({
      path: ["months"],
      code: "too_many_months",
      message: `Un calendrier a ${MONTHS_MAX} mois au plus.`
    })
  }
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

export interface CalendarDetails {
  name?: string
  world_id?: number
  state?: string | null
  list_on_explore?: boolean
  color?: string | null
  weekdays?: string[]
  week_start?: number
}

/** What else a months update may replace (see `saveCalendar`) */
export interface CalendarChanges {
  leapRules?: LeapRule[]
  seasons?: Season[]
  eras?: Era[]
  today?: RPGDate | null
  categories?: CategoryInput[]
  moons?: MoonInput[]
  details?: CalendarDetails
}

/**
 * Replaces a calendar's months with `months` (ordered by position, else as listed): months with
 * an id are kept, others added, missing ones deleted, and event dates follow their month when
 * months move (see `update_calendar_months`). Events dated in a deleted month are kept as
 * orphans: those dates get month -1, and the month's name is kept with the event. Leap rules, seasons, eras and `today`, when given,
 * are in the new month order. Without them:
 * - the calendar's leap rules follow their months, and go with a deleted month;
 * - its seasons follow their first month, else start with their next month left (see
 *   `moveSeasons`);
 * - its eras' dates follow their months, and a month one of them is in cannot be deleted;
 * - today follows its month.
 *
 * Throws a validation error when the months, rules, seasons and eras do not fit together, when
 * today falls on a day an era removes, or when a deleted month still has an era date, or today
 * (without a new today). The calendar's events are marked orphaned, or no longer, as their dates
 * still exist or not (see `orphanChanges`). Categories, moons and the calendar's own details are
 * replaced when given. All of it is saved together, or none of it (see `save_calendar`).
 */
export async function saveCalendar(
  client: SupabaseClient,
  calendarId: number,
  months: MonthInput[],
  { leapRules, seasons, eras, today, categories, moons, details }: CalendarChanges = {}
) {
  const sortedMonths = inCalendarOrder(months)
  const stored = await storedCalendarMonths(client, calendarId)
  const newIndexById = new Map(sortedMonths.map((month, index) => [month.id, index]))
  const newIndexOf = (oldIndex: number) => {
    const id = stored.months[oldIndex]?.id
    return id === undefined ? undefined : newIndexById.get(id)
  }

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
  if (issues.length) throw validationError(issues, CALENDAR_MONTHS_INVALID)

  const frame = calendarFrame(
    sortedMonths.map((month, position) => ({ ...month, id: undefined, position })),
    rules,
    newEras
  )
  const events = await storedEventDates(client, calendarId)
  const { orphan, restore } = orphanChanges(events, newIndexOf, frame)

  const { error } = await client.rpc("save_calendar", {
    target_calendar: calendarId,
    new_months: sortedMonths.map((month) => ({ id: month.id ?? null, ...toMonthRow(month) })),
    new_leap_rules: rules,
    new_today: today ?? null,
    new_seasons: newSeasons,
    new_eras: newEras,
    orphan_events: orphan,
    restore_events: restore,
    new_categories: categories ? toCategoryRows(categories) : null,
    new_moons: moons ? toMoonRows(moons) : null,
    new_details: details ?? null
  })

  if (error?.message === "month_has_era") throw monthHasEraError()
  if (error?.message === "month_has_today") {
    throw monthsError("month_has_today", "Le mois supprimé contient la date du jour du calendrier.")
  }
  if (error?.message === "unknown_month") {
    throw monthsError(
      "unknown_month",
      "Un mois n'appartient pas à ce calendrier, ou apparaît deux fois."
    )
  }
  if (error) {
    throw categoriesError(error.message) ?? moonsError(error.message) ?? writeError(error)
  }
}

function monthHasEraError() {
  return monthsError("month_has_era", "Un mois supprimé contient le début ou la fin d'une ère.")
}

/** A refused change that one of the months causes */
function monthsError(code: string, message: string) {
  return validationError([{ path: ["months"], code, message }], CALENDAR_MONTHS_INVALID)
}
