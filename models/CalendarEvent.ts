import { z } from "zod"
import { CATEGORY_MAX, categoryIdsSchema, type Category, type LinkedCategory } from "./Category"
import type { Moderation } from "./Moderation"
import { dateSchema, dateShiftSchema, type RPGDate } from "./Date"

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
  /** Null (from the API, or once cleared in a form) or missing: a single-day event */
  endDate?: RPGDate | null
  description?: string
  category?: Category | null
  secondaryCategories?: LinkedCategory[]
  hidden?: boolean
  wiki?: string
  repeat?: EventRepeat | null
  /**
   * Whether the event's dates no longer exist in its calendar (a day an era ending its year
   * early removes, a leap day its rule no longer gives). Set by the API when the calendar
   * changes; orphaned events are kept, but not shown.
   */
  orphaned?: boolean
  /**
   * A date in a month deleted since keeps its day and year, and gets month -1 (no month): the
   * months after the deleted one move down a place, so its old index would point to another
   * month. The deleted month's name is kept here, so that the GM still sees the old date.
   */
  removedMonths?: RemovedMonths | null
  moderation?: Moderation | null
}

/**
 * Names of the deleted months an orphaned event's dates were in (see
 * `CalendarEvent.removedMonths`)
 */
export interface RemovedMonths {
  startDate?: string
  endDate?: string
  repeatUntil?: string
}

/** Longest name of a deleted month: the longest a month's name can be */
export const REMOVED_MONTH_NAME_MAX = 64

const removedMonthName = z.string().min(1).max(REMOVED_MONTH_NAME_MAX)

export const removedMonthsSchema = z.strictObject({
  startDate: removedMonthName.optional(),
  endDate: removedMonthName.optional(),
  repeatUntil: removedMonthName.optional()
})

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

/** Lengths of an event's texts; the description is HTML, its tags count */
export const EVENT_TITLE_MAX = 120
export const EVENT_DESCRIPTION_MAX = 2400
export const EVENT_LOCATION_MAX = 160
export const EVENT_WIKI_MAX = 2048
export const EVENT_CATEGORIES_MAX = 10

/**
 * Body validation schema for post requests (insert and update)
 */
export const postEventBodySchema = z.object({
  event: z.object({
    title: z.string().max(EVENT_TITLE_MAX),
    description: z.string().max(EVENT_DESCRIPTION_MAX).optional().nullable(),
    location: z.string().max(EVENT_LOCATION_MAX).optional().nullable(),
    startDate: dateSchema.required(),
    endDate: dateSchema.optional().nullable(),
    hidden: z.boolean().optional().nullable(),
    repeat: repeatSchema.optional().nullable(),
    category: z
      .object({
        id: z.number().int(),
        name: z.string(),
        color: z.string().nullable().default("black")
      })
      .optional()
      .nullable(),
    categoryIds: categoryIdsSchema.max(EVENT_CATEGORIES_MAX).optional(),
    secretCategoryIds: categoryIdsSchema.max(EVENT_CATEGORIES_MAX).optional()
  }),
  calendarId: z.coerce.number().int().positive()
})
export type PostEventRequest = z.infer<typeof postEventBodySchema>

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function isCalendarEvent(object: any): object is CalendarEvent {
  return "startDate" in object
}

/** Most events a calendar may be created with (a template's sample events, an imported file's) */
export const CALENDAR_EVENTS_MAX = 2000

export const CALENDAR_EVENTS_LIMIT = 5000

const eventIdsSchema = z.array(z.number().int().positive()).min(1).max(CALENDAR_EVENTS_LIMIT)

export const eventChangesSchema = z
  .strictObject({
    category: z.number().int().positive().nullable().optional(),
    addCategoryIds: categoryIdsSchema.max(EVENT_CATEGORIES_MAX).optional(),
    removeCategoryIds: categoryIdsSchema.max(CATEGORY_MAX).optional(),
    hidden: z.boolean().optional(),
    location: z.string().trim().min(1).max(EVENT_LOCATION_MAX).nullable().optional(),
    shift: dateShiftSchema
      .refine(({ amount }) => amount !== 0, {
        message: "The dates must move",
        path: ["amount"]
      })
      .optional()
  })
  .refine(
    (changes) =>
      Object.values(changes).some((value) =>
        Array.isArray(value) ? value.length > 0 : value !== undefined
      ),
    { message: "At least one field must change" }
  )
  .refine(
    ({ addCategoryIds, removeCategoryIds }) =>
      !addCategoryIds?.some((id) => removeCategoryIds?.includes(id)),
    { message: "A category is both added and removed", path: ["removeCategoryIds"] }
  )

export type EventChanges = z.infer<typeof eventChangesSchema>

export const patchEventsSchema = z.object({
  ids: eventIdsSchema,
  changes: eventChangesSchema
})

export const deleteEventsSchema = z.object({ ids: eventIdsSchema })

/**
 * A link to an event's wiki page. Only web addresses: the link is shown to viewers, and an
 * imported file could carry a `javascript:` one.
 */
export const eventWikiSchema = z
  .string()
  .trim()
  .pipe(z.url({ protocol: /^https?$/ }).max(EVENT_WIKI_MAX))

export function isWebLink(link?: string | null): link is string {
  return eventWikiSchema.safeParse(link).success
}

/**
 * An event sent with a new calendar: its category is the index of one of the categories sent
 * with it, which have no ids yet. Its dates are checked against the calendar by the API, except
 * an orphaned event's: an imported calendar keeps the events its own calendar had orphaned.
 */
export const calendarEventInputSchema = z.object({
  title: z.string().trim().min(1).max(EVENT_TITLE_MAX),
  description: z.string().max(EVENT_DESCRIPTION_MAX).optional().nullable(),
  location: z.string().max(EVENT_LOCATION_MAX).optional().nullable(),
  startDate: dateSchema,
  endDate: dateSchema.optional().nullable(),
  hidden: z.boolean().default(false),
  repeat: repeatSchema.optional().nullable(),
  /** Index in the calendar's categories, as sent */
  category: z.number().int().min(0).optional().nullable(),
  otherCategories: z
    .array(z.object({ category: z.number().int().min(0), secret: z.boolean().optional() }))
    .optional(),
  wiki: eventWikiSchema.optional().nullable(),
  /** Whether the event's dates no longer exist in the calendar (see `CalendarEvent.orphaned`) */
  orphaned: z.boolean().default(false),
  /** The deleted months the event's dates were in (see `CalendarEvent.removedMonths`) */
  removedMonths: removedMonthsSchema.optional().nullable()
})

export type CalendarEventInput = z.input<typeof calendarEventInputSchema>

export interface CalendarEventInputIssue {
  code: "unknown_category" | "same_category" | "too_many_categories"
  /** Index of the event, in the list as given */
  event: number
  field: "category" | "otherCategories"
}

/**
 * What keeps events sent with a new calendar from being saved: a category it was not sent with,
 * the same category twice, or too many of them
 */
export function calendarEventInputIssues(
  events: Pick<CalendarEventInput, "category" | "otherCategories">[],
  categoryCount: number
): CalendarEventInputIssue[] {
  return events.flatMap(({ category, otherCategories = [] }, event) => {
    const others = otherCategories.map((other) => other.category)
    const all = category == null ? others : [category, ...others]
    const issues: CalendarEventInputIssue[] = []

    if (category != null && category >= categoryCount) {
      issues.push({ code: "unknown_category", event, field: "category" })
    }
    if (others.some((other) => other >= categoryCount)) {
      issues.push({ code: "unknown_category", event, field: "otherCategories" })
    }
    if (new Set(all).size < all.length) {
      issues.push({ code: "same_category", event, field: "otherCategories" })
    }
    if (all.length > EVENT_CATEGORIES_MAX) {
      issues.push({ code: "too_many_categories", event, field: "otherCategories" })
    }
    return issues
  })
}

export const EVENT_INPUT_ISSUE_MESSAGES: Record<CalendarEventInputIssue["code"], string> = {
  unknown_category: "An event is in a category the calendar is not sent with",
  same_category: "An event is in the same category twice",
  too_many_categories: `An event has at most ${EVENT_CATEGORIES_MAX} categories`
}
