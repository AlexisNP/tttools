import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { RPGDate } from "@@/models/Date"
import { daysToRPGDate, rpgDateToDays, rpgSpanInDays } from "./days"
import type { CalendarFrame } from "./frame"
import { REPEAT_CYCLE_LIMIT, REPEAT_STEPS_MAX, repeatSteps, type RepeatSteps } from "./repeatSteps"

/**
 * Occurrences of repeated events, worked out from their rule for the period being looked at
 * (they are never stored).
 *
 * Steps are counted from the start date: occurrence k starts k × `every` days, months or years
 * later. A monthly (or yearly) step landing on a day its month does not have that year (a leap
 * day, the 31st…) is skipped, and does not count towards `count`, as is one landing on a day
 * an era ending its year early removes. Monthly steps only count regular months, not extra
 * days. Each occurrence lasts as long as the event itself.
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

export const COUNTED_STEPS_MAX = 2_000_000

/**
 * Occurrences of `event` overlapping the period from `from` to `to` (both included; no `to`: no
 * end), in order, at most `limit` of them. Not repeating events have one occurrence at most.
 */
export function eventOccurrences(
  event: RepeatableEvent,
  from: RPGDate,
  to: RPGDate | null,
  frame: CalendarFrame,
  limit = OCCURRENCES_LIMIT
): EventOccurrence[] {
  const lastDay = to ? rpgDateToDays(to, frame) : Infinity
  const length = eventLength(event, frame)
  const occurrences: EventOccurrence[] = []

  for (const { index, start } of occurrenceStarts(
    event,
    rpgDateToDays(from, frame) - length,
    to,
    frame
  )) {
    if (start > lastDay || occurrences.length >= limit) break
    occurrences.push(toOccurrence(event, { index, start }, frame))
  }
  return occurrences
}

function toOccurrence(
  event: RepeatableEvent,
  { index, start }: { index: number; start: number },
  frame: CalendarFrame
): EventOccurrence {
  return {
    index,
    startDate: daysToRPGDate(start, frame),
    ...(event.endDate && {
      endDate: daysToRPGDate(start + eventLength(event, frame), frame)
    })
  }
}

/** Whether any occurrence of `event` overlaps the period from `from` to `to` */
export function hasOccurrenceBetween(
  event: RepeatableEvent,
  from: RPGDate,
  to: RPGDate,
  frame: CalendarFrame
): boolean {
  return eventOccurrences(event, from, to, frame, 1).length > 0
}

/** First occurrence of `event` still going on `from` or starting after it, if any */
export function nextOccurrence(
  event: RepeatableEvent,
  from: RPGDate,
  frame: CalendarFrame
): EventOccurrence | null {
  return eventOccurrences(event, from, null, frame, 1)[0] ?? null
}

/** Last occurrence of `event` starting on `before` or earlier, if any */
export function previousOccurrence(
  event: RepeatableEvent,
  before: RPGDate,
  frame: CalendarFrame
): EventOccurrence | null {
  const first = rpgDateToDays(event.startDate, frame)
  const until = event.repeat?.until ? rpgDateToDays(event.repeat.until, frame) : Infinity
  const last = Math.min(rpgDateToDays(before, frame), until)
  if (!(last >= first)) return null
  const widest = REPEAT_STEPS_MAX * (event.repeat?.every ?? 1) * frame.averageDaysPerYear

  // Look back over a period doubling each time, rather than walking from the event's start
  for (let span = 64; ; span *= 2) {
    const from = Math.max(first, last - span)
    let found: { index: number; start: number } | null = null
    for (const occurrence of occurrenceStarts(event, from, before, frame)) {
      if (occurrence.start > last) break
      found = occurrence
    }
    if (found) return toOccurrence(event, found, frame)
    // Back to the event's start without finding any: the series ended earlier (count)
    if (from === first || span > widest) return null
  }
}

/**
 * The occurrence of `events` nearest to the period from `from` to `to` (both included), outside
 * it, in `direction`: the first one starting after `to`, or the last one ending before `from` (an
 * occurrence without an end ends on its start). Going back by ends lands on the nearest period
 * showing an event: by starts, a long event ending just before would send far back, past shorter
 * ones. Occurrences overlapping the period are passed over, as they are already in view: the
 * occurrence of the same event after (or before) them counts instead. Ties keep the event coming
 * first in `events`. Null when there is none.
 */
export function nearestOccurrenceOutside<E extends RepeatableEvent>(
  events: readonly E[],
  from: RPGDate,
  to: RPGDate,
  direction: "next" | "prev",
  frame: CalendarFrame
): { event: E; occurrence: EventOccurrence } | null {
  const first = rpgDateToDays(from, frame)
  const last = rpgDateToDays(to, frame)
  let nearest: { event: E; occurrence: EventOccurrence; day: number } | null = null

  for (const event of events) {
    const found =
      direction === "next"
        ? firstStartingAfter(event, last, frame)
        : lastEndingBefore(event, first, frame)
    if (!found) continue

    const closer =
      !nearest || (direction === "next" ? found.day < nearest.day : found.day > nearest.day)
    if (closer) nearest = { event, ...found }
  }

  return nearest && { event: nearest.event, occurrence: nearest.occurrence }
}

/**
 * The first occurrence of `event` starting after the day `last`, with its start (as days). From
 * the next day, an occurrence may still be going on, started on `last` or before: occurrences of
 * one event never overlap, so the one after it starts later, and two of them are enough.
 */
function firstStartingAfter(
  event: RepeatableEvent,
  last: number,
  frame: CalendarFrame
): { occurrence: EventOccurrence; day: number } | null {
  const fromNextDay = eventOccurrences(event, daysToRPGDate(last + 1, frame), null, frame, 2)
  for (const occurrence of fromNextDay) {
    const day = rpgDateToDays(occurrence.startDate, frame)
    if (day > last) return { occurrence, day }
  }
  return null
}

/**
 * The last occurrence of `event` ending before the day `first`, with its last day (as days). The
 * last one starting before `first` may still be going on that day: the one before it, ending
 * before it starts, is the one.
 */
function lastEndingBefore(
  event: RepeatableEvent,
  first: number,
  frame: CalendarFrame
): { occurrence: EventOccurrence; day: number } | null {
  const lastDay = ({ startDate, endDate }: EventOccurrence) =>
    rpgSpanInDays(startDate, endDate, frame)[1]

  const latest = previousOccurrence(event, daysToRPGDate(first - 1, frame), frame)
  if (!latest) return null
  if (lastDay(latest) < first) return { occurrence: latest, day: lastDay(latest) }

  const before = previousOccurrence(
    event,
    daysToRPGDate(rpgDateToDays(latest.startDate, frame) - 1, frame),
    frame
  )
  return before && { occurrence: before, day: lastDay(before) }
}

/**
 * Number of occurrences of `event`: its count, or how many fit before its end date. Null when
 * it repeats forever; 1 when it does not repeat.
 */
export function seriesLength(event: RepeatableEvent, frame: CalendarFrame): number | null {
  if (!event.repeat) return 1
  if (event.repeat.count) return event.repeat.count
  if (!event.repeat.until) return null
  return (previousOccurrence(event, event.repeat.until, frame)?.index ?? 0) + 1
}

/** Days from an occurrence's first day to its last (0 for a single-day event) */
function eventLength(event: RepeatableEvent, frame: CalendarFrame): number {
  if (!event.endDate) return 0
  const days = rpgDateToDays(event.endDate, frame) - rpgDateToDays(event.startDate, frame)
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
  latest: RPGDate | null,
  frame: CalendarFrame
): Generator<{ index: number; start: number }> {
  const first = rpgDateToDays(event.startDate, frame)
  if (!Number.isFinite(first) || !Number.isFinite(earliest)) return
  const repeat = event.repeat

  if (!repeat) {
    if (first >= earliest) yield { index: 0, start: first }
    return
  }

  const count = repeat.count ?? Infinity
  const until = repeat.until ? rpgDateToDays(repeat.until, frame) : Infinity

  if (repeat.unit === "day") {
    for (let k = Math.max(0, Math.ceil((earliest - first) / repeat.every)); k < count; k++) {
      const start = first + k * repeat.every
      if (start > until) return
      yield { index: k, start }
    }
    return
  }

  const steps = repeatSteps(event.startDate, repeat.unit, repeat.every, frame)
  const { day, month, year } = event.startDate
  const indexOf =
    steps && stepCounter(steps, frame, `${repeat.unit}/${repeat.every}/${day}/${month}/${year}`)
  // No month to step from (a monthly repeat from extra days, refused when saving), or a start
  // day its month never has: the event alone
  if (!steps || !indexOf) {
    if (first >= earliest) yield { index: 0, start: first }
    return
  }

  const lastStep = latest ? steps.stepBefore(latest) : Infinity
  let missed = 0
  for (
    let n = Math.max(0, steps.stepBefore(daysToRPGDate(earliest, frame)));
    n <= lastStep && missed <= REPEAT_STEPS_MAX;
    n++
  ) {
    const date = steps.dateOf(n)
    if (!date) {
      missed++
      continue
    }
    missed = 0
    const index = indexOf(n)
    if (index >= count) return

    const start = rpgDateToDays(date, frame)
    if (start > until) return
    if (start >= earliest) yield { index, start }
  }
}

/** Occurrence index of a step that fits: how many steps before it fit */
type StepCounter = (n: number) => number

/** Counters worked out for a frame, by repeat rule and start date */
const stepCounters = new WeakMap<
  CalendarFrame,
  { byRule: Map<string, StepCounter | null>; stepsLeft: number }
>()

/**
 * Numbers the steps that fit (whose month has the start day that year). Which steps fit comes
 * round again every `cycle` steps: counting the fitting ones in a cycle once numbers any step
 * without walking all the steps before it. Null when no step fits in a cycle. Steps on days
 * eras remove do not come round again: they count in the cycle, and are taken off after. Kept
 * for the frame, as previous occurrences and long series ask again and again.
 */
function stepCounter(steps: RepeatSteps, frame: CalendarFrame, key: string): StepCounter | null {
  let counters = stepCounters.get(frame)
  if (!counters) {
    counters = { byRule: new Map(), stepsLeft: COUNTED_STEPS_MAX }
    stepCounters.set(frame, counters)
  }
  if (!counters.byRule.has(key)) {
    const cost = steps.alwaysFits
      ? 0
      : Math.min(
          counters.stepsLeft,
          steps.cycle > REPEAT_CYCLE_LIMIT ? REPEAT_STEPS_MAX : steps.cycle
        )
    counters.stepsLeft -= cost
    counters.byRule.set(key, newStepCounter(steps, cost))
  }
  return counters.byRule.get(key)!
}

function newStepCounter(steps: RepeatSteps, countable: number): StepCounter | null {
  const { cycle } = steps

  if (steps.alwaysFits) return (n) => n

  if (cycle > REPEAT_CYCLE_LIMIT || cycle > countable) {
    // Too long a cycle to work out: count the steps one by one, from where the last count got to
    if (!steps.dateOf(0)) return null
    let counted = 0
    let fitting = 0
    return (n) => {
      const exact = Math.min(n, countable)
      if (exact < counted) [counted, fitting] = [0, 0]
      for (; counted < exact; counted++) if (steps.dateOf(counted)) fitting++
      return fitting + n - exact
    }
  }

  const removed = steps.removedSteps
  const removedSet = new Set(removed)
  const fits = (n: number) => steps.dateOf(n) !== null || removedSet.has(n)

  const fittingBefore = [0]
  for (let n = 0; n < cycle; n++) fittingBefore.push(fittingBefore[n]! + (fits(n) ? 1 : 0))
  const perCycle = fittingBefore[cycle]!
  if (!perCycle) return null
  return (n) => {
    let removedBefore = 0
    while (removedBefore < removed.length && removed[removedBefore]! < n) removedBefore++
    return Math.floor(n / cycle) * perCycle + fittingBefore[n % cycle]! - removedBefore
  }
}
