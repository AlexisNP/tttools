import type { RPGDate } from "@@/models/Date"
import type { CalendarStructure } from "./structure"
import { seasonOf, type Season } from "@@/models/Season"
import { daysToRPGDate, rpgDateToDays } from "#shared/utils/calendar"

/** A season and the day of a month it starts on, in a given year */
export interface SeasonStartDay {
  season: Season
  day: number
}

/** Which season a day is in, and the days seasons start on */
export function useCalendarSeasons({
  seasons,
  frame,
  getMonthDays
}: Pick<CalendarStructure, "seasons" | "frame" | "getMonthDays">) {
  const hasSeasons = computed<boolean>(() => seasons.value.length > 0)

  /** The season `date` is in (its year does not matter); none without seasons */
  function getSeason(date: Pick<RPGDate, "month" | "day">): Season | undefined {
    return seasonOf(date, seasons.value)
  }

  /**
   * The seasons starting during `month` of `year`, in order, with the day each starts on: a
   * season starting on a day the month lacks that year (29 February outside leap years)
   * starts the day after, maybe in the next month. A lone season never starts: it lasts all
   * year.
   */
  function getSeasonStarts(month: number, year: number): SeasonStartDay[] {
    const days = getMonthDays(month, year)
    if (seasons.value.length < 2 || days < 1) return []

    const firstDay = rpgDateToDays({ day: 1, month, year }, frame.value)
    let previous = getSeason(daysToRPGDate(firstDay - 1, frame.value))
    const starts: SeasonStartDay[] = []
    for (let day = 1; day <= days; day++) {
      const season = getSeason({ month, day })!
      if (season !== previous) starts.push({ season, day })
      previous = season
    }
    return starts
  }

  return { hasSeasons, getSeason, getSeasonStarts }
}

export type CalendarSeasons = ReturnType<typeof useCalendarSeasons>
