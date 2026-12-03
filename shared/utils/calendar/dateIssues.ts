import type { CalendarEvent, EventRepeat } from "@@/models/CalendarEvent"
import { isRegularMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import { rpgDaysBetween } from "./days"
import { isRemovedDate, monthDays, type CalendarFrame } from "./frame"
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

/**
 * Whether a date is one of the calendar's: its month exists, and has that day that year (leap
 * days included, days an era removes left out)
 */
export function isCalendarDate(date: RPGDate, frame: CalendarFrame): boolean {
  const month = Number(date.month)
  if (!Number.isInteger(month) || !frame.months[month]) return false
  const day = Number(date.day)
  return (
    day >= 1 && day <= monthDays(month, Number(date.year), frame) && !isRemovedDate(date, frame)
  )
}

/**
 * Whether an event is orphaned: its start or end date no longer exists in its calendar (a day
 * an era ending its year early removes, a leap day its rule no longer gives…). A repeat's last
 * date does not count: the series still has its occurrences, and ends where that date would be.
 * Orphaned events are kept, but not shown (the API marks them, see `calendar_events.orphaned`).
 */
export function isOrphanedEvent(
  event: Pick<CalendarEvent, "startDate" | "endDate">,
  frame: CalendarFrame
): boolean {
  return (
    !isCalendarDate(event.startDate, frame) ||
    (!!event.endDate && !isCalendarDate(event.endDate, frame))
  )
}
