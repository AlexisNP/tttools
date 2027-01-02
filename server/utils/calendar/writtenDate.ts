import type { SupabaseClient } from "@supabase/supabase-js"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import { eraSpans, eraYear, type Era } from "@@/models/Era"
import type { LeapRule } from "@@/models/LeapRule"
import { calendarFrame, frameEraCalendar } from "#shared/utils/calendar"

export interface DatedCalendar {
  months: CalendarMonth[]
  leapRules: LeapRule[]
  eras: Era[] | null
}

export type WriteDate = (date: RPGDate, removedMonth?: string) => string

export function dateWriter({ months, leapRules, eras }: DatedCalendar): WriteDate {
  const frame = calendarFrame(months, leapRules, eras ?? [])
  const spans = eraSpans(frame.eras, frameEraCalendar(frame))
  return (date, removedMonth) => {
    const { year, span } = eraYear(date, spans)
    const month = frame.months[date.month]?.name || removedMonth || "?"
    return [date.day, month, year, ...(span ? [span.era.acronym] : [])].join(" ")
  }
}

export async function readDateWriters(
  client: SupabaseClient,
  calendarIds: number[]
): Promise<Map<number, WriteDate>> {
  const ids = [...new Set(calendarIds)]
  if (!ids.length) return new Map()

  const { data, error } = await client
    .from("calendars")
    .select(`id, leapRules:leap_rules, eras, months:calendar_months (${MONTH_FIELDS})`)
    .in("id", ids)
    .overrideTypes<(DatedCalendar & { id: number })[], { merge: false }>()
  if (error) throw unknownError()

  return new Map(data.map(({ id, ...calendar }) => [id, dateWriter(calendar)]))
}
