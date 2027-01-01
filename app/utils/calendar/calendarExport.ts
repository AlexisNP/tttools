import type { z } from "zod"
import { postCalendarSchema, type Calendar } from "@@/models/CalendarConfig"
import type { CalendarEvent, CalendarEventInput } from "@@/models/CalendarEvent"
import {
  CALENDAR_EXPORT_FORMAT,
  CALENDAR_EXPORT_VERSION,
  calendarExportSchema,
  type CalendarExport,
  type CalendarExportCalendar
} from "@@/models/CalendarExport"
import { inCalendarOrder } from "@@/models/CalendarMonth"
import {
  categoryNameKey,
  isPrivateEvent,
  isSecretCategory,
  onlySecretCategoryKeys,
  type Category
} from "@@/models/Category"
import type { RPGDate } from "@@/models/Date"
import { brokenEventIssue, calendarFrame } from "#shared/utils/calendar"
import { withoutMentions } from "#shared/utils/mentions"

export interface CalendarExportOptions {
  /**
   * Whether hidden events, hidden categories (with their events) and hidden moons go in the
   * file. Without them, the file is a copy the GM can give their players.
   */
  withPrivate: boolean
  /** When the file is made; tests pass a fixed date */
  now?: Date
}

/** The body `/api/calendars/create` takes, as an imported file gives it */
export type ImportedCalendar = z.output<typeof postCalendarSchema>

/** What keeps a file from being imported, as the API reports its own validation errors */
export interface CalendarImportIssue {
  path: PropertyKey[]
  code: string
  message: string
}

export type CalendarImportResult =
  { success: true; data: ImportedCalendar } | { success: false; issues: CalendarImportIssue[] }

/** A date on its own, without whatever else the stored JSON may hold */
function dateOf({ day, month, year }: RPGDate): RPGDate {
  return { day, month, year }
}

/**
 * An event as a file holds it: its categories as indexes in the file's categories, and only the
 * fields it has, so the file stays short and readable
 */
function eventOf(
  event: CalendarEvent,
  categoryIndexes: Map<string, number>,
  withPrivate: boolean
): CalendarEventInput {
  const indexOf = ({ name }: Category) => categoryIndexes.get(categoryNameKey(name))
  const category = event.category ? indexOf(event.category) : null
  const otherCategories = (event.secondaryCategories ?? []).flatMap((other) => {
    const index = indexOf(other)
    const secret = isSecretCategory(other)
    if (index === undefined || (secret && !withPrivate)) return []
    return [{ category: index, ...(secret && { secret }) }]
  })

  return {
    title: event.title,
    ...(event.description && {
      description: withPrivate ? event.description : withoutMentions(event.description)
    }),
    ...(event.location && { location: event.location }),
    startDate: dateOf(event.startDate),
    ...(event.endDate && { endDate: dateOf(event.endDate) }),
    ...(event.hidden && { hidden: true }),
    ...(event.repeat && {
      repeat: {
        unit: event.repeat.unit,
        every: event.repeat.every,
        ...(event.repeat.until && { until: dateOf(event.repeat.until) }),
        ...(event.repeat.count && { count: event.repeat.count })
      }
    }),
    ...(category != null && { category }),
    ...(otherCategories.length && { otherCategories }),
    ...(event.wiki && { wiki: event.wiki }),
    ...(event.orphaned && { orphaned: true }),
    ...(event.orphaned && event.removedMonths && { removedMonths: { ...event.removedMonths } })
  }
}

/**
 * A calendar as a file: everything it takes to create it again, from a calendar loaded in full
 * (with its events, categories and moons). Broken events are left out (see `brokenEventIssue`):
 * the import would refuse them. Orphaned events go in the file.
 */
export function toCalendarExport(
  calendar: Calendar,
  { withPrivate, now = new Date() }: CalendarExportOptions
): CalendarExport {
  const weekdays = calendar.weekdays ?? []
  const frame = calendarFrame(calendar.months, calendar.leapRules ?? [], calendar.eras ?? [])
  const events = calendar.events
    .filter((event) => withPrivate || !isPrivateEvent(event))
    .filter((event) => !brokenEventIssue(event, frame))
  const secretKeys = onlySecretCategoryKeys(events)
  const categories = calendar.categories.filter(
    ({ name, hidden }) => withPrivate || (!hidden && !secretKeys.has(categoryNameKey(name)))
  )
  const categoryIndexes = new Map(
    categories.map((category, index) => [categoryNameKey(category.name), index])
  )

  const exported: CalendarExportCalendar = {
    name: calendar.name,
    ...(calendar.color && { color: calendar.color }),
    ...(calendar.today && { today: dateOf(calendar.today) }),
    months: inCalendarOrder(calendar.months).map((month) => ({
      name: month.name,
      days: month.days,
      ...(month.kind === "extra" && {
        kind: "extra" as const,
        ...(month.inWeek === false && { inWeek: false })
      })
    })),
    weekdays,
    weekStart: weekdays.length ? (calendar.weekStart ?? 0) : 0,
    leapRules: (calendar.leapRules ?? []).map(({ month, days, every, offset }) => ({
      month,
      days,
      every,
      offset
    })),
    seasons: (calendar.seasons ?? []).map((season) => ({
      name: season.name,
      month: season.month,
      ...(season.day && { day: season.day }),
      ...(season.color && { color: season.color })
    })),
    eras: (calendar.eras ?? []).map((era) => ({
      name: era.name,
      acronym: era.acronym,
      start: dateOf(era.start),
      ...(era.end && { end: dateOf(era.end) }),
      resetYears: era.resetYears,
      endsYear: era.endsYear
    })),
    categories: categories.map((category) => ({
      name: category.name,
      ...(category.color && { color: category.color }),
      hidden: !!category.hidden
    })),
    moons: (calendar.moons ?? [])
      .filter((moon) => withPrivate || !moon.hidden)
      .map(({ name, cycle, shift, rounding, color, shadowColor, hidden }) => ({
        name,
        cycle,
        shift,
        rounding,
        color,
        shadowColor,
        hidden
      })),
    events: events.map((event) => eventOf(event, categoryIndexes, withPrivate))
  }

  return {
    format: CALENDAR_EXPORT_FORMAT,
    version: CALENDAR_EXPORT_VERSION,
    exportedAt: now.toISOString(),
    calendar: exported
  }
}

/**
 * The calendar a file holds, as the body that creates it in the world `worldId`, always as a
 * draft; or what is wrong with the file. The file must be a calendar file of a version this app
 * knows, and its calendar pass the checks of a new calendar. The API then checks the events'
 * dates against the months.
 */
export function fromCalendarExport(file: unknown, worldId: number): CalendarImportResult {
  const envelope = calendarExportSchema.safeParse(file)
  const body = envelope.success
    ? postCalendarSchema.safeParse({
        ...envelope.data.calendar,
        worldId,
        state: "draft",
        listOnExplore: false
      })
    : envelope

  if (body.success) return { success: true, data: body.data as ImportedCalendar }

  return {
    success: false,
    issues: body.error.issues.map(({ path, code, message }) => ({ path, code, message }))
  }
}
