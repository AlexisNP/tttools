import type { CalendarEvent } from "@@/models/CalendarEvent"
import { isYearInRange, type DateShift } from "@@/models/Date"
import { eventDateIssues, type EventDateIssue } from "./dateIssues"
import { daysToRPGDate, isSameRPGDate, rpgDateToDays, rpgDaysBetween } from "./days"
import { shiftDate } from "./distances"
import type { CalendarFrame } from "./frame"

type EventDates = Pick<CalendarEvent, "startDate" | "endDate" | "repeat">

export type MovedEventDates =
  { dates: EventDates; isFitted: boolean } | { issue: EventDateIssue["code"] | "year_out_of_range" }

export function movedEventDates(
  { startDate, endDate, repeat }: EventDates,
  shift: DateShift,
  frame: CalendarFrame,
  weekLength: number
): MovedEventDates {
  const [stored] = eventDateIssues(startDate, endDate, frame, repeat)
  if (stored) return { issue: stored.code }

  const start = shiftDate(startDate, shift, frame, weekLength)
  const end = endDate
    ? daysToRPGDate(rpgDateToDays(start, frame) + rpgDaysBetween(startDate, endDate, frame), frame)
    : null
  const until = repeat?.until && shiftDate(repeat.until, shift, frame, weekLength)
  const dates: EventDates = {
    startDate: start,
    endDate: end,
    repeat: repeat && until ? { ...repeat, until } : (repeat ?? null)
  }

  if ([start, end, until].some((date) => date && !isYearInRange(date.year))) {
    return { issue: "year_out_of_range" }
  }
  const [moved] = eventDateIssues(start, end, frame, dates.repeat)
  if (moved) return { issue: moved.code }

  const back = shiftDate(start, { ...shift, amount: -shift.amount }, frame, weekLength)
  const isFitted =
    (shift.unit === "months" || shift.unit === "years") && !isSameRPGDate(back, startDate, frame)
  return { dates, isFitted }
}
