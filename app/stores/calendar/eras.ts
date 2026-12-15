import type { RPGDate } from "@@/models/Date"
import type { CalendarStructure } from "./structure"
import {
  compareEraDates,
  dayAfterEra,
  eraSpans,
  eraYear,
  type EraSpan,
  type EraYear
} from "@@/models/Era"
import { frameEraCalendar } from "#shared/utils/calendar"

/** An era's first or last day, on a day of a month in a given year */
export interface EraMark {
  span: EraSpan
  day: number
  kind: "start" | "end"
}

/** A year as shown from a given day on: in an era's count, or plain (see `getEraYears`) */
export interface EraYearFrom extends EraYear {
  /** The first day this year count is shown on, within the period asked for */
  from: RPGDate
}

/** Years as eras count them, and the days eras start and end on */
export function useCalendarEras({
  eras,
  frame,
  getMonthDays
}: Pick<CalendarStructure, "eras" | "frame" | "getMonthDays">) {
  const hasEras = computed<boolean>(() => eras.value.length > 0)
  /** Eras in start order, with their year counts (see `eraSpans`) */
  const spans = computed<EraSpan[]>(() => eraSpans(eras.value, frameEraCalendar(frame.value)))

  /** The year `date` is in, as shown: in its era's count, or plain outside every era */
  function getEraYear(date: RPGDate): EraYear {
    return eraYear(date, spans.value)
  }

  /** A year as shown: "210 AL" in an era, "3209" outside every era */
  function formatEraYear({ year, span }: EraYear): string {
    return span ? `${year} ${span.era.acronym}` : `${year}`
  }

  /** `date`'s year as shown: "210 AL" in an era, "3209" outside every era */
  function formatYear(date: RPGDate): string {
    return formatEraYear(getEraYear(date))
  }

  /**
   * The year counts shown from `from` to `to` (both included), in order, each with the first
   * day it is shown on: one, unless an era starts or ends in between ("3300 AL", then "1 AC")
   */
  function getEraYears(from: RPGDate, to: RPGDate): EraYearFrom[] {
    const inPeriod = (date: RPGDate) =>
      compareEraDates(from, date) < 0 && compareEraDates(date, to) <= 0
    // The days the year count may change on: eras' first days, and days after their last
    const changes = spans.value.flatMap(({ era }) => {
      const after = era.end && dayAfterEra(era.end, era.endsYear, frameEraCalendar(frame.value))
      return [era.start, ...(after ? [after] : [])].filter(inPeriod)
    })

    const years: EraYearFrom[] = []
    for (const day of [from, ...changes.sort(compareEraDates)]) {
      const shown = getEraYear(day)
      const last = years.at(-1)
      if (last && last.year === shown.year && last.span?.era === shown.span?.era) continue
      years.push({ ...shown, from: day })
    }
    return years
  }

  /**
   * The first and last days of eras in `month` of `year`, in day order. An era's first day
   * falling on a day an earlier era removes is not marked (it never comes).
   */
  function getEraMarks(month: number, year: number): EraMark[] {
    const days = getMonthDays(month, year)
    const inMonth = (date: RPGDate | undefined): date is RPGDate =>
      !!date &&
      Number(date.month) === month &&
      Number(date.year) === year &&
      Number(date.day) <= days

    return spans.value
      .flatMap((span) => [
        ...(inMonth(span.era.start)
          ? [{ span, day: Number(span.era.start.day), kind: "start" as const }]
          : []),
        ...(inMonth(span.era.end)
          ? [{ span, day: Number(span.era.end.day), kind: "end" as const }]
          : [])
      ])
      .sort((a, b) => a.day - b.day || (a.kind === "end" ? -1 : 1))
  }

  /** Whether an era ends `year` early, removing the days after its end */
  function isShortYear(year: number): boolean {
    return frame.value.cuts.has(Number(year))
  }

  /**
   * Years as shown from `from` to `to`: "Farene 210 AL", or with an era starting in between
   * "210 AL · 1 AN" (see `getEraYears`)
   */
  function formatEraYears(from: RPGDate, to: RPGDate): string {
    return getEraYears(from, to).map(formatEraYear).join(" · ")
  }

  return {
    hasEras,
    spans,
    getEraYear,
    formatEraYear,
    formatYear,
    getEraYears,
    formatEraYears,
    getEraMarks,
    isShortYear
  }
}

export type CalendarEras = ReturnType<typeof useCalendarEras>
