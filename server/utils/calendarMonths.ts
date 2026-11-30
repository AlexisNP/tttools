import type { SupabaseClient } from "@supabase/supabase-js"
import { inCalendarOrder, isRegularMonth, type CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import { leapRuleIssues, moveLeapRules, type LeapRule } from "@@/models/LeapRule"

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
    message: "Les mois ou les jours bissextiles du calendrier ne sont pas valides.",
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

/** Problems with months and leap rules together (each month is checked by its schema) */
export function calendarMonthsIssues(sortedMonths: MonthInput[], leapRules: LeapRule[]) {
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
  return issues
}

/** A calendar's months (id and position, in calendar order) and leap rules, as stored */
export async function storedCalendarMonths(client: SupabaseClient, calendarId: number) {
  const { data, error } = await client
    .from("calendars")
    .select(`leapRules:leap_rules, months:calendar_months (${MONTH_FIELDS})`)
    .eq("id", calendarId)
    .maybeSingle<{ leapRules: LeapRule[]; months: CalendarMonth[] }>()

  if (error) throw unknownError()
  // Not visible: writes would be refused anyway, which answers 500
  if (!data) throw unknownError()

  const months = data.months.toSorted(
    (a, b) => a.position - b.position || (a.id ?? 0) - (b.id ?? 0)
  )
  return { months, leapRules: data.leapRules }
}

/**
 * Replaces a calendar's months with `months` (ordered by position, else as listed): months with
 * an id are kept, others added, missing ones deleted, and event dates follow their month when
 * months move (see `update_calendar_months`). Without `leapRules`, the calendar's rules follow
 * their months, and go with a deleted month. `today`, when given, is in the new month order;
 * without it, today follows its month.
 *
 * Throws a validation error when the months and rules do not fit together, or when a deleted
 * month still has events, or today (without a new today).
 */
export async function saveCalendarMonths(
  client: SupabaseClient,
  calendarId: number,
  months: MonthInput[],
  leapRules?: LeapRule[],
  today?: RPGDate | null
) {
  const sortedMonths = inCalendarOrder(months)
  let rules = leapRules

  if (!rules) {
    const stored = await storedCalendarMonths(client, calendarId)
    const newIndexById = new Map(sortedMonths.map((month, index) => [month.id, index]))
    rules = moveLeapRules(stored.leapRules, (oldIndex) =>
      newIndexById.get(stored.months[oldIndex]?.id)
    )
  }

  const issues = calendarMonthsIssues(sortedMonths, rules)
  if (issues.length) throw validationError(issues)

  const { error } = await client.rpc("update_calendar_months", {
    target_calendar: calendarId,
    new_months: sortedMonths.map((month) => ({ id: month.id ?? null, ...toMonthRow(month) })),
    new_leap_rules: rules,
    new_today: today ?? null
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
