import type { CalendarEvent, EventRepeat } from "@@/models/CalendarEvent"
import { isRegularMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import { rpgDaysBetween } from "./days"
import { fitDateToYear, isRemovedDate, monthDays, type CalendarFrame } from "./frame"
import { shortestRepeatGap } from "./repeatSteps"

/** A problem with an event's dates or repeat rule, against its calendar's months */
export interface EventDateIssue {
  field: "startDate" | "endDate" | "repeatUntil" | "repeat"
  code:
    | "month_out_of_year"
    | "day_out_of_month"
    /** On a day an era ending its year early removes */
    | "after_year_end"
    | "before_start"
    | "longer_than_interval"
    | "monthly_on_extra_days"
}

/**
 * Checks event dates against a calendar: each date's month must exist in the year and its day
 * in the month (and not be removed by an era ending its year early), and the end (if any) must
 * not come before the start.
 *
 * For a repeated event, the repeat's end date is checked the same way, and an occurrence may
 * not last longer than the gap to the next one (occurrences of a series never overlap). Extra
 * days do not repeat monthly: monthly repeats only count regular months.
 */
export function eventDateIssues(
  start: RPGDate,
  end: RPGDate | null | undefined,
  frame: CalendarFrame,
  repeat?: Pick<EventRepeat, "unit" | "every" | "until"> | null
): EventDateIssue[] {
  const issues: EventDateIssue[] = []

  const check = (field: EventDateIssue["field"], date: RPGDate) => {
    if (!Number.isInteger(date.month) || !frame.months[date.month]) {
      issues.push({ field, code: "month_out_of_year" })
      return false
    }
    if (isRemovedDate(date, frame)) {
      issues.push({ field, code: "after_year_end" })
      return false
    }
    // Leap days only exist in some years, and leap-only extra days have no days in the others
    if (date.day < 1 || date.day > monthDays(date.month, date.year, frame)) {
      issues.push({ field, code: "day_out_of_month" })
      return false
    }
    return true
  }

  const startIsValid = check("startDate", start)
  const endIsValid = !end || check("endDate", end)
  const untilIsValid = !repeat?.until || check("repeatUntil", repeat.until)

  if (!startIsValid) return issues

  if (repeat?.unit === "month" && !isRegularMonth(frame.months[start.month]!)) {
    issues.push({ field: "repeat", code: "monthly_on_extra_days" })
  }

  if (end && endIsValid && rpgDaysBetween(start, end, frame) < 0) {
    issues.push({ field: "endDate", code: "before_start" })
  } else if (end && endIsValid && repeat) {
    const length = rpgDaysBetween(start, end, frame) + 1
    if (length > shortestRepeatGap(repeat, start, frame)) {
      issues.push({ field: "repeat", code: "longer_than_interval" })
    }
  }

  if (repeat?.until && untilIsValid && rpgDaysBetween(start, repeat.until, frame) < 0) {
    issues.push({ field: "repeatUntil", code: "before_start" })
  }

  return issues
}

/** Why a date is not one of its calendar's (see `calendarDateIssue`) */
export type CalendarDateIssue = "month_out_of_year" | "after_year_end" | "day_out_of_month"

/**
 * Why a date is not one of the calendar's, checked as `eventDateIssues` checks each date: its
 * month is missing (a deleted month leaves month -1), an era ending its year early removes the
 * day, or the month does not have that day that year (leap days included). Null when it is one.
 */
export function calendarDateIssue(date: RPGDate, frame: CalendarFrame): CalendarDateIssue | null {
  const month = Number(date.month)
  if (!Number.isInteger(month) || !frame.months[month]) return "month_out_of_year"
  if (isRemovedDate(date, frame)) return "after_year_end"
  const day = Number(date.day)
  if (day < 1 || day > monthDays(month, Number(date.year), frame)) return "day_out_of_month"
  return null
}

/**
 * Whether a date is one of the calendar's: its month exists, and has that day that year (leap
 * days included, days an era removes left out)
 */
export function isCalendarDate(date: RPGDate, frame: CalendarFrame): boolean {
  return calendarDateIssue(date, frame) === null
}

type DatedEvent = Pick<CalendarEvent, "startDate" | "endDate" | "repeat">

/** The first of an orphaned event's dates that no longer exists, and why */
export interface OrphanedEventIssue {
  field: "startDate" | "endDate" | "repeatUntil"
  code: CalendarDateIssue
}

/**
 * Why an event is orphaned: its start or end date no longer exists in its calendar (a day an
 * era ending its year early removes, a leap day its rule no longer gives…), or its repeat ends
 * in a month the calendar no longer has. Null when it is not orphaned.
 *
 * A repeat's last date on a day that no longer exists does not orphan the event: the series
 * still has its occurrences, and ends where that date would be. In a deleted month (month -1)
 * it does, as that date has no place in the year at all.
 */
export function orphanedEventIssue(
  event: DatedEvent,
  frame: CalendarFrame
): OrphanedEventIssue | null {
  const start = calendarDateIssue(event.startDate, frame)
  if (start) return { field: "startDate", code: start }

  const end = event.endDate && calendarDateIssue(event.endDate, frame)
  if (end) return { field: "endDate", code: end }

  const until = event.repeat?.until && calendarDateIssue(event.repeat.until, frame)
  if (until === "month_out_of_year") return { field: "repeatUntil", code: until }

  return null
}

/**
 * Whether an event is orphaned (see `orphanedEventIssue`). Orphaned events are kept, but not
 * shown (the API marks them, see `calendar_events.orphaned`).
 */
export function isOrphanedEvent(event: DatedEvent, frame: CalendarFrame): boolean {
  return orphanedEventIssue(event, frame) !== null
}

/**
 * Why an event is broken: its dates exist, but no longer fit together (an end before the start
 * once months are reordered, a repeat its months no longer allow, a repeat ending on a day that
 * no longer exists…). The first issue `eventDateIssues` finds, or null. An orphaned event is not
 * broken: its dates are missing (see `orphanedEventIssue`).
 *
 * Broken events stay on the calendar, but the API refuses to save them until they are fixed.
 */
export function brokenEventIssue(event: DatedEvent, frame: CalendarFrame): EventDateIssue | null {
  if (isOrphanedEvent(event, frame)) return null
  return eventDateIssues(event.startDate, event.endDate, frame, event.repeat)[0] ?? null
}

/**
 * The event with dates that exist, to move an orphaned or broken event from: each date that
 * no longer exists becomes the nearest one in its year (a deleted month gives the year's first
 * month with days), an end or a repeat's last date before the start is dropped, and the names
 * of deleted months are cleared. Dates that exist are kept.
 */
export function salvagedEvent<T extends CalendarEvent>(event: T, frame: CalendarFrame): T {
  const existing = (date: RPGDate) =>
    calendarDateIssue(date, frame) ? fitDateToYear(date, frame) : date
  const afterStart = (date: RPGDate | null | undefined) =>
    date && rpgDaysBetween(startDate, existing(date), frame) >= 0 ? existing(date) : null

  const startDate = existing(event.startDate)
  const salvaged: T = { ...event, startDate, removedMonths: null }

  // Null rather than missing: the update request then clears the stored date
  if (event.endDate) salvaged.endDate = afterStart(event.endDate)
  if (event.repeat?.until)
    salvaged.repeat = { ...event.repeat, until: afterStart(event.repeat.until) }

  return salvaged
}
