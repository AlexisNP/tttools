import { z } from "zod"
import type { CalendarEventInput } from "./CalendarEvent"
import type { CalendarMonth } from "./CalendarMonth"
import type { Category } from "./Category"
import type { RPGColor } from "./Color"
import type { RPGDate } from "./Date"
import type { Era } from "./Era"
import type { LeapRule } from "./LeapRule"
import type { Moon } from "./Moon"
import type { Season } from "./Season"

/** What a calendar file says it is, so the import can tell it from any other JSON file */
export const CALENDAR_EXPORT_FORMAT = "leim-tools/calendar"

/**
 * Version of the file's layout. Bumped when the layout changes, so that the app can still read
 * older files, and can tell a file made by a newer app from a broken one.
 */
export const CALENDAR_EXPORT_VERSION = 1

/**
 * A calendar as a file holds it: the body `/api/calendars/create` takes, without the world and
 * the state, as an imported calendar starts as a draft in the world it is imported into. No ids
 * either: months are in calendar order (leap rules, seasons, eras and dates point to them by
 * index), and each event's categories are indexes in `categories`.
 */
export interface CalendarExportCalendar {
  name: string
  color?: RPGColor
  today?: RPGDate
  months: Pick<CalendarMonth, "name" | "days" | "kind" | "inWeek">[]
  /** Empty when the calendar has no weeks (`weekStart` is then 0) */
  weekdays: string[]
  weekStart: number
  leapRules: LeapRule[]
  seasons: Season[]
  eras: Era[]
  categories: (Required<Pick<Category, "name" | "hidden">> & Pick<Category, "color">)[]
  moons: Omit<Moon, "id">[]
  events: CalendarEventInput[]
}

/** A calendar file: what it is, its layout's version, when it was made, and the calendar */
export interface CalendarExport {
  format: typeof CALENDAR_EXPORT_FORMAT
  version: number
  /** When the file was made, as an ISO date and time */
  exportedAt: string
  calendar: CalendarExportCalendar
}

/**
 * What a file must be for the import to read it: a calendar file, of a version this app knows.
 * The calendar itself is checked as a new calendar is (`postCalendarSchema`), once the world it
 * goes into is known, then by the API against its months.
 */
export const calendarExportSchema = z.object({
  format: z.literal(CALENDAR_EXPORT_FORMAT),
  version: z.number().int().min(1).max(CALENDAR_EXPORT_VERSION),
  exportedAt: z.string().optional(),
  calendar: z.record(z.string(), z.unknown())
})
