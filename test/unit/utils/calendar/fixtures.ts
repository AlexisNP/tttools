import type { CalendarEvent, EventRepeat } from "@@/models/CalendarEvent"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import { calendarFrame, type EventOccurrence } from "#shared/utils/calendar"

/** A 3-month year with unequal months: 30 + 28 + 31 = 89 days */
export const months: CalendarMonth[] = [
  { name: "Primo", days: 30, position: 0 },
  { name: "Secundo", days: 28, position: 1 },
  { name: "Tertio", days: 31, position: 2 }
]
export const frame = calendarFrame(months)
export const date = (day: number, month: number, year: number): RPGDate => ({ day, month, year })

export const event = (
  startDate: RPGDate,
  repeat: EventRepeat | null = null,
  endDate?: RPGDate
): Pick<CalendarEvent, "startDate" | "endDate" | "repeat"> => ({ startDate, endDate, repeat })

/** Occurrences as "index:day/month/year" (and "→day/month/year" for an end) */
export const brief = (occurrences: EventOccurrence[]) =>
  occurrences.map(
    ({ index, startDate: s, endDate: e }) =>
      `${index}:${s.day}/${s.month}/${s.year}${e ? `→${e.day}/${e.month}/${e.year}` : ""}`
  )
