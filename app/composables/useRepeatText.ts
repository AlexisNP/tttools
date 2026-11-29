import type { CalendarEvent, EventRepeat } from "@@/models/CalendarEvent"
import { seriesLength } from "#shared/utils/eventRepeat"

/**
 * Repeated events in words: the rule ("Every 2 months, 12 times") and which occurrence one is
 * ("Occurrence 3 of 12"), translated.
 */
export function useRepeatText() {
  const { t } = useI18n()
  const { getFormattedDateTitle } = useCalendar()
  const { sortedMonths } = storeToRefs(useCalendar())

  function describeRule(repeat: EventRepeat): string {
    const every = t(
      `entity.calendar.event.repeat.${repeat.unit}`,
      { count: repeat.every },
      repeat.every
    )
    if (repeat.count) {
      const times = t("entity.calendar.event.repeat.times", { count: repeat.count }, repeat.count)
      return `${every}, ${times}`
    }
    if (repeat.until) {
      const date = getFormattedDateTitle(repeat.until, true)
      return `${every}, ${t("entity.calendar.event.repeat.until", { date })}`
    }
    return every
  }

  /** `index` counts from 0 (the event itself) */
  function describeOccurrence(series: CalendarEvent, index: number): string {
    const number = index + 1
    const total = seriesLength(series, sortedMonths.value)
    return total
      ? t("entity.calendar.event.repeat.occurrenceOf", { number, total })
      : t("entity.calendar.event.repeat.occurrence", { number })
  }

  return { describeRule, describeOccurrence }
}
