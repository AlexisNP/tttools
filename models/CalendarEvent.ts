import { z } from "zod"
import type { Category } from "./Category"
import { dateSchema, type RPGDate } from "./Date"

/** Step between two occurrences of a repeated event */
export type RepeatUnit = "day" | "month" | "year"

/**
 * How an event repeats: every `every` days, months or years from its start date, until a date
 * or for a number of times (never both; neither means forever). A monthly (or yearly) event on
 * a day the month does not have (that year, for leap days) is skipped that month. Monthly
 * repeats count regular months only: extra days are stepped over, and never repeat monthly.
 */
export interface EventRepeat {
  unit: RepeatUnit
  every: number
  /** Last date an occurrence may start on */
  until?: RPGDate | null
  /** Number of occurrences, the first one included */
  count?: number | null
}

export const repeatUnits = ["day", "month", "year"] as const satisfies readonly RepeatUnit[]

/** Upper bounds, to keep rules sane (and occurrence lists short) */
export const REPEAT_MAX_EVERY = 1000
export const REPEAT_MAX_COUNT = 1000

export const repeatSchema = z
  .object({
    unit: z.enum(repeatUnits),
    every: z.number().int().min(1).max(REPEAT_MAX_EVERY),
    until: dateSchema.optional().nullable(),
    count: z.number().int().min(1).max(REPEAT_MAX_COUNT).optional().nullable()
  })
  .refine((repeat) => !(repeat.until && repeat.count), {
    message: "A repeat ends on a date or after a number of times, not both",
    path: ["count"]
  })

export interface CalendarEvent {
  id?: number
  title: string
  location?: string
  startDate: RPGDate
  endDate?: RPGDate
  description?: string
  category?: Category
  secondaryCategories?: Category[]
  hidden?: boolean
  wiki?: string
  repeat?: EventRepeat | null
  /**
   * Whether the event's dates no longer exist in its calendar (a day an era ending its year
   * early removes, a leap day its rule no longer gives). Set by the API when the calendar
   * changes; orphaned events are kept, but not shown.
   */
  orphaned?: boolean
}

/**
 * An event as drawn on the calendar: one of its occurrences, with that occurrence's dates.
 * Not repeating events have a single occurrence, the event itself.
 */
export interface CalendarEventOccurrence extends CalendarEvent {
  /** 0 for the event itself, then 1, 2… for its repeats */
  occurrence: number
  /** The event as saved: what edits, deletions and moves apply to */
  series: CalendarEvent
}

/** The saved event behind an occurrence (an event that is not an occurrence is returned as is) */
export function seriesOf(event: CalendarEvent | CalendarEventOccurrence): CalendarEvent {
  return "series" in event ? event.series : event
}

/**
 * Body validation schema for post requests (insert and update)
 */
export const postEventBodySchema = z.object({
  event: z.object({
    title: z.string().max(120),
    description: z.string().max(1200).optional().nullable(),
    location: z.string().max(160).optional().nullable(),
    startDate: dateSchema.required(),
    endDate: dateSchema.optional().nullable(),
    hidden: z.boolean().optional().nullable(),
    repeat: repeatSchema.optional().nullable(),
    category: z
      .object({
        id: z.number().int(),
        name: z.string(),
        color: z.string().default("black")
      })
      .optional()
      .nullable()
  }),
  calendarId: z.coerce.number().int().positive()
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function isCalendarEvent(object: any): object is CalendarEvent {
  return "startDate" in object
}
