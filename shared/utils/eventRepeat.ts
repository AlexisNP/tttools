import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import { daysToRPGDate, rpgDateToDays } from "./calendarDate"

/**
 * Occurrences of repeated events, worked out from their rule for the period being looked at
 * (they are never stored).
 *
 * Steps are counted from the start date: occurrence k starts k × `every` days, months or years
 * later. A monthly (or yearly) step landing on a day its month does not have is skipped, and
 * does not count towards `count`. Each occurrence lasts as long as the event itself.
 */

/** One occurrence of an event: the event itself is occurrence 0 */
export interface EventOccurrence {
  index: number
  startDate: RPGDate
  /** Only for events with an end date */
  endDate?: RPGDate
}

type RepeatableEvent = Pick<CalendarEvent, "startDate" | "endDate" | "repeat">

/** Most occurrences returned in one go, whatever the period */
export const OCCURRENCES_LIMIT = 1000

/**
 * Occurrences of `event` overlapping the period from `from` to `to` (both included; no `to`: no
 * end), in order, at most `limit` of them. Not repeating events have one occurrence at most.
 */
export function eventOccurrences(
  event: RepeatableEvent,
  from: RPGDate,
  to: RPGDate | null,
  sortedMonths: CalendarMonth[],
  limit = OCCURRENCES_LIMIT
): EventOccurrence[] {
  const lastDay = to ? rpgDateToDays(to, sortedMonths) : Infinity
  const length = eventLength(event, sortedMonths)
  const occurrences: EventOccurrence[] = []

  for (const { index, start } of occurrenceStarts(
    event,
    rpgDateToDays(from, sortedMonths) - length,
    sortedMonths
  )) {
    if (start > lastDay || occurrences.length >= limit) break
    occurrences.push(toOccurrence(event, { index, start }, sortedMonths))
  }
  return occurrences
}

function toOccurrence(
  event: RepeatableEvent,
  { index, start }: { index: number; start: number },
  sortedMonths: CalendarMonth[]
): EventOccurrence {
  return {
    index,
    startDate: daysToRPGDate(start, sortedMonths),
    ...(event.endDate && {
      endDate: daysToRPGDate(start + eventLength(event, sortedMonths), sortedMonths)
    })
  }
}

/** Whether any occurrence of `event` overlaps the period from `from` to `to` */
export function hasOccurrenceBetween(
  event: RepeatableEvent,
  from: RPGDate,
  to: RPGDate,
  sortedMonths: CalendarMonth[]
): boolean {
  return eventOccurrences(event, from, to, sortedMonths, 1).length > 0
}

/** First occurrence of `event` still going on `from` or starting after it, if any */
export function nextOccurrence(
  event: RepeatableEvent,
  from: RPGDate,
  sortedMonths: CalendarMonth[]
): EventOccurrence | null {
  return eventOccurrences(event, from, null, sortedMonths, 1)[0] ?? null
}

/** Last occurrence of `event` starting on `before` or earlier, if any */
export function previousOccurrence(
  event: RepeatableEvent,
  before: RPGDate,
  sortedMonths: CalendarMonth[]
): EventOccurrence | null {
  const first = rpgDateToDays(event.startDate, sortedMonths)
  const until = event.repeat?.until ? rpgDateToDays(event.repeat.until, sortedMonths) : Infinity
  const last = Math.min(rpgDateToDays(before, sortedMonths), until)
  if (last < first) return null

  // Look back over a period doubling each time, rather than walking from the event's start
  for (let span = 64; ; span *= 2) {
    const from = Math.max(first, last - span)
    let found: { index: number; start: number } | null = null
    for (const occurrence of occurrenceStarts(event, from, sortedMonths)) {
      if (occurrence.start > last) break
      found = occurrence
    }
    if (found) return toOccurrence(event, found, sortedMonths)
    // Back to the event's start without finding any: the series ended earlier (count)
    if (from === first) return null
  }
}

/**
 * Number of occurrences of `event`: its count, or how many fit before its end date. Null when
 * it repeats forever; 1 when it does not repeat.
 */
export function seriesLength(event: RepeatableEvent, sortedMonths: CalendarMonth[]): number | null {
  if (!event.repeat) return 1
  if (event.repeat.count) return event.repeat.count
  if (!event.repeat.until) return null
  return (previousOccurrence(event, event.repeat.until, sortedMonths)?.index ?? 0) + 1
}

/** Days from an occurrence's first day to its last (0 for a single-day event) */
function eventLength(event: RepeatableEvent, sortedMonths: CalendarMonth[]): number {
  if (!event.endDate) return 0
  const days =
    rpgDateToDays(event.endDate, sortedMonths) - rpgDateToDays(event.startDate, sortedMonths)
  return Math.max(0, days)
}

/**
 * Start (in days) of each occurrence starting on `earliest` or later, in order. It jumps straight
 * to the first one instead of walking from the event's start, so far-away periods cost nothing.
 * Endless for a rule without end: the caller stops.
 */
function* occurrenceStarts(
  event: RepeatableEvent,
  earliest: number,
  sortedMonths: CalendarMonth[]
): Generator<{ index: number; start: number }> {
  const first = rpgDateToDays(event.startDate, sortedMonths)
  const repeat = event.repeat

  if (!repeat) {
    if (first >= earliest) yield { index: 0, start: first }
    return
  }

  const count = repeat.count ?? Infinity
  const until = repeat.until ? rpgDateToDays(repeat.until, sortedMonths) : Infinity

  if (repeat.unit === "day") {
    for (let k = Math.max(0, Math.ceil((earliest - first) / repeat.every)); k < count; k++) {
      const start = first + k * repeat.every
      if (start > until) return
      yield { index: k, start }
    }
    return
  }

  // Months and years: a year is `monthsPerYear` months, and lands on the same month every time
  const monthsPerYear = sortedMonths.length
  const step = repeat.unit === "year" ? repeat.every * monthsPerYear : repeat.every
  const day = Number(event.startDate.day)
  const firstMonth = Number(event.startDate.year) * monthsPerYear + Number(event.startDate.month)
  const monthIn = (absolute: number) => ((absolute % monthsPerYear) + monthsPerYear) % monthsPerYear
  const fits = (n: number) => sortedMonths[monthIn(firstMonth + n * step)]!.days >= day

  // Which steps fit repeats every `cycle` steps: count the fitting ones in a cycle once, to
  // number an occurrence without walking all the steps before it
  const cycle = monthsPerYear / gcd(step, monthsPerYear)
  const fittingBefore = [0]
  for (let n = 0; n < cycle; n++) fittingBefore.push(fittingBefore[n]! + (fits(n) ? 1 : 0))
  const perCycle = fittingBefore[cycle]!
  if (!perCycle) return
  const indexOf = (n: number) => Math.floor(n / cycle) * perCycle + fittingBefore[n % cycle]!

  // Start at the step whose month holds `earliest`, or the one before it
  const earliestDate = daysToRPGDate(earliest, sortedMonths)
  const earliestMonth = earliestDate.year * monthsPerYear + earliestDate.month
  for (let n = Math.max(0, Math.floor((earliestMonth - firstMonth) / step)); ; n++) {
    if (!fits(n)) continue
    const index = indexOf(n)
    if (index >= count) return

    const month = firstMonth + n * step
    const start = rpgDateToDays(
      { day, month: monthIn(month), year: Math.floor(month / monthsPerYear) },
      sortedMonths
    )
    if (start > until) return
    if (start >= earliest) yield { index, start }
  }
}

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a
}
