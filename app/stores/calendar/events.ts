import type { RPGDate } from "@@/models/Date"
import { seriesOf, type CalendarEvent, type CalendarEventOccurrence } from "@@/models/CalendarEvent"
import {
  categoryNameKey,
  isPrivateEvent,
  isSecretCategory,
  onlySecretCategoryKeys,
  type Category,
  type LinkedCategory
} from "@@/models/Category"
import {
  brokenEventIssue,
  eventOccurrences,
  isOrphanedEvent,
  isRPGDateInSpan,
  nearestOccurrenceOutside,
  nextOccurrence,
  OCCURRENCES_LIMIT,
  previousOccurrence,
  rpgSpanInDays,
  type EventOccurrence
} from "#shared/utils/calendar"
import type { CalendarDates } from "./dates"
import type { CalendarDisplay } from "./display"
import type { CalendarStructure } from "./structure"
import type { CalendarView } from "./view"

export const MONTH_OCCURRENCES_MAX = 5_000

/** The calendar's events, and their occurrences in the view */
export function useCalendarEvents({
  frame,
  categories,
  defaultDate,
  isGuestPreview,
  compareDates,
  convertDateToDays,
  viewBounds,
  currentConfig
}: Pick<CalendarStructure, "frame" | "categories" | "defaultDate"> &
  Pick<CalendarDisplay, "isGuestPreview"> &
  Pick<CalendarDates, "compareDates" | "convertDateToDays"> &
  Pick<CalendarView, "viewBounds" | "currentConfig">) {
  const baseEvents = ref<CalendarEvent[]>([])

  /**
   * Events whose dates no longer exist in the calendar (see `isOrphanedEvent`): kept, but not
   * shown, as their dates would land on other days. Oldest first, by their dates as stored
   * (day numbers need dates that exist): a deleted month (-1) comes first in its year.
   */
  const orphanedEvents = computed<CalendarEvent[]>(() =>
    baseEvents.value
      .filter((event) => isOrphanedEvent(event, frame.value))
      .sort(
        (a, b) =>
          Number(a.startDate.year) - Number(b.startDate.year) ||
          Number(a.startDate.month) - Number(b.startDate.month) ||
          Number(a.startDate.day) - Number(b.startDate.day)
      )
  )

  /**
   * Events whose dates exist but no longer fit together (see `brokenEventIssue`), oldest first.
   * They stay on the calendar: their days exist.
   */
  const brokenEvents = computed<CalendarEvent[]>(() =>
    baseEvents.value
      .filter((event) => brokenEventIssue(event, frame.value) !== null)
      .sort((a, b) => compareDates(a.startDate, b.startDate))
  )

  const keptEvents = computed<CalendarEvent[]>(() =>
    baseEvents.value
      .filter((event) => !isOrphanedEvent(event, frame.value))
      .sort((a, b) => compareDates(a.startDate, b.startDate, "desc"))
  )

  function withoutSecretCategories(event: CalendarEvent): CalendarEvent {
    if (!event.secondaryCategories?.some(isSecretCategory)) return event
    const shown = {
      ...event,
      secondaryCategories: event.secondaryCategories.filter((other) => !isSecretCategory(other)),
      series: event
    }
    return shown
  }

  // Order base events by dates, orphaned ones left out, and private ones in the guest preview
  const allEvents = computed<CalendarEvent[]>(() =>
    isGuestPreview.value
      ? keptEvents.value
          .filter((event) => !isPrivateEvent(event) && !event.moderation?.hiddenAt)
          .map(withoutSecretCategories)
      : keptEvents.value
  )

  /** The categories viewers see: in the guest preview, without private ones and secret ones */
  const shownCategories = computed<Category[]>(() => {
    if (!isGuestPreview.value) return categories.value
    const secretKeys = onlySecretCategoryKeys(baseEvents.value)
    return categories.value.filter(
      ({ name, hidden }) => !hidden && !secretKeys.has(categoryNameKey(name))
    )
  })

  const datedEvents = computed(() =>
    allEvents.value.map((event) => {
      const { startDate, endDate, repeat } = event
      const dates = {
        startDate: { ...startDate },
        endDate: endDate && { ...endDate },
        repeat: repeat && { ...repeat, until: repeat.until && { ...repeat.until } }
      }
      const [first, last] = rpgSpanInDays(dates.startDate, dates.endDate, frame.value)
      return { ...dates, event, first, last: repeat ? Infinity : last }
    })
  )

  // Occurrences of the events in the current view: an event belongs to a view when any of its
  // days falls in the viewed period. A repeated event appears once per occurrence.
  // A computed rather than a watched ref: during the server render a watcher only runs once,
  // before the calendar data is set, so the server would render (and the payload would carry)
  // no events. It still follows .push/.splice on the events and changes to their dates, since
  // it reads them all.
  const currentEvents = computed<CalendarEventOccurrence[]>(() => computeCurrentEvents())

  // Days (as day numbers, see rpgDateToDays) of the current view with at least one event
  // happening, for views marking days rather than drawing events (one lookup per day instead of
  // a pass over every occurrence). Only worked out when a view reads it.
  const daysWithEvents = computed<Set<number>>(() => {
    const [from, to] = viewBounds.value.map((date) => convertDateToDays(date)) as [number, number]
    const days = new Set<number>()

    for (const event of currentEvents.value) {
      const [first, last] = rpgSpanInDays(event.startDate, event.endDate, frame.value)
      for (let day = Math.max(first, from); day <= Math.min(last, to); day++) days.add(day)
    }
    return days
  })

  /** Whether at least one event is happening on that date (within the current view) */
  function hasEventOn(date: RPGDate): boolean {
    return daysWithEvents.value.has(convertDateToDays(date))
  }

  /**
   * Whether the event is happening on that date (from its start to its end, both included)
   */
  function isDateDuringEvent(event: CalendarEvent, date: RPGDate): boolean {
    return isRPGDateInSpan(date, event.startDate, event.endDate, frame.value)
  }

  /** An event drawn as one of its occurrences */
  function asOccurrence(
    event: CalendarEvent,
    occurrence: EventOccurrence
  ): CalendarEventOccurrence {
    return {
      ...event,
      startDate: occurrence.startDate,
      endDate: occurrence.endDate,
      occurrence: occurrence.index,
      series: seriesOf(event)
    }
  }

  /**
   * The occurrence to show for an event outside the calendar grid (search results): its next
   * one from today (or the one going on), else its last one when the series is over
   */
  function nearestOccurrence(event: CalendarEvent): CalendarEventOccurrence {
    const occurrence = nextOccurrence(event, defaultDate.value, frame.value) ??
      previousOccurrence(event, defaultDate.value, frame.value) ?? {
        index: 0,
        startDate: event.startDate,
        endDate: event.endDate ?? undefined
      }
    return asOccurrence(event, occurrence)
  }

  /** Occurrences of every event overlapping the current view, in chronological order */
  function computeCurrentEvents(): CalendarEventOccurrence[] {
    const [from, to] = viewBounds.value
    const [firstDay, lastDay] = [convertDateToDays(from), convertDateToDays(to)]

    const most = currentConfig.value.viewType === "month" ? MONTH_OCCURRENCES_MAX : Infinity
    const shown: CalendarEventOccurrence[] = []

    for (const dated of datedEvents.value) {
      if (shown.length >= most) break
      if (dated.last < firstDay || dated.first > lastDay) continue
      const limit = Math.min(OCCURRENCES_LIMIT, most - shown.length)
      for (const occurrence of eventOccurrences(dated, from, to, frame.value, limit)) {
        shown.push(asOccurrence(dated.event, occurrence))
      }
    }
    return shown.sort((a, b) => compareDates(a.startDate, b.startDate, "desc"))
  }

  /**
   * The event to jump to from the current view, in `direction`: the first occurrence starting
   * after the view, or the last one ending before it (see `nearestOccurrenceOutside`), with the
   * date to jump to: its start going forward, its end (else its start) going back, so that the
   * new view shows it. Null when there is none.
   */
  function findEventOutsideView(
    direction: "next" | "prev"
  ): { event: CalendarEventOccurrence; targetDate: RPGDate } | null {
    const [from, to] = viewBounds.value
    const found = nearestOccurrenceOutside(datedEvents.value, from, to, direction, frame.value)
    if (!found) return null

    const event = asOccurrence(found.event.event, found.occurrence)
    const targetDate = direction === "next" ? event.startDate : (event.endDate ?? event.startDate)
    return { event, targetDate }
  }

  // Events hold their own copy of their categories: an edited category (its name, its colour)
  // replaces them, so that the events show it at once
  watch(categories, (updated) => {
    const byId = new Map(updated.map((category) => [category.id, category]))
    const refreshed = ({ id, secret }: LinkedCategory) => {
      const category = id && byId.get(id)
      return category && { ...category, ...(secret && { secret }) }
    }
    for (const event of baseEvents.value) {
      if (event.category) event.category = refreshed(event.category) || event.category
      if (event.secondaryCategories?.length) {
        event.secondaryCategories = event.secondaryCategories.map(
          (other) => refreshed(other) || { ...other }
        )
      }
    }
  })

  return {
    baseEvents,
    orphanedEvents,
    brokenEvents,
    keptEvents,
    allEvents,
    shownCategories,
    currentEvents,
    hasEventOn,
    isDateDuringEvent,
    nearestOccurrence,
    findEventOutsideView
  }
}

export type CalendarEvents = ReturnType<typeof useCalendarEvents>
