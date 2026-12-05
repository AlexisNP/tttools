import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGColor } from "@@/models/Color"
import { MOON_DEFAULT_COLOR, MOON_DEFAULT_SHADOW_COLOR, type Moon } from "@@/models/Moon"
import type { Season } from "@@/models/Season"
import type { TemplateLocale } from "./types"

/**
 * Months numbered in the order given. An `extra` one is a block of extra days, outside the week
 * unless `inWeek`.
 */
export function monthList(
  months: Array<{ name: string; days: number; extra?: boolean; inWeek?: boolean }>
): CalendarMonth[] {
  return months.map(({ name, days, extra, inWeek }, position) =>
    extra
      ? { name, days, position, kind: "extra", inWeek: inWeek ?? false }
      : { name, days, position }
  )
}

/** Names of the four seasons, in the order they come from spring */
const SEASON_NAMES: Record<TemplateLocale, [string, string, string, string]> = {
  en: ["Spring", "Summer", "Autumn", "Winter"],
  fr: ["Printemps", "Été", "Automne", "Hiver"]
}
const SEASON_COLORS: [RPGColor, RPGColor, RPGColor, RPGColor] = ["green", "yellow", "orange", "sky"]

/** Spring, summer, autumn and winter, starting on the given days (month index and day) */
export function fourSeasons(
  locale: TemplateLocale,
  starts: [Omit<Season, "name">, Omit<Season, "name">, Omit<Season, "name">, Omit<Season, "name">]
): Season[] {
  return starts.map((start, index) => ({
    name: SEASON_NAMES[locale][index]!,
    month: start.month,
    ...(start.day && start.day > 1 && { day: start.day }),
    color: SEASON_COLORS[index]
  }))
}

/** A moon of a template, visible and with the phase rounded to the nearest */
export function templateMoon(
  moon: Pick<Moon, "name" | "cycle"> & Partial<Omit<Moon, "id" | "name" | "cycle">>
): Omit<Moon, "id"> {
  return {
    shift: 0,
    rounding: "round",
    color: MOON_DEFAULT_COLOR,
    shadowColor: MOON_DEFAULT_SHADOW_COLOR,
    hidden: false,
    ...moon
  }
}

/** Days from 1 January of year 0 (proleptic Gregorian, year 0 being 1 BC) to 1 January 1970 */
const DAYS_TO_UNIX_EPOCH = 719_528
const DAY_MS = 86_400_000

/**
 * Days from 1 January of year 0 to the given day of the proleptic Gregorian calendar (month
 * from 0): the day numbers of a Gregorian template's frame (see `rpgDateToDays`), which has a
 * year 0 too, leap like every 400th year.
 */
export function gregorianDays(year: number, month: number, day: number): number {
  const date = new Date(Date.UTC(2000, month, day))
  // Date.UTC reads years 0 to 99 as 1900 to 1999
  date.setUTCFullYear(year)
  return Math.round(date.getTime() / DAY_MS) + DAYS_TO_UNIX_EPOCH
}

/** The day of `now` where the user is, as `gregorianDays` numbers it */
export function localGregorianDays(now: Date): number {
  return gregorianDays(now.getFullYear(), now.getMonth(), now.getDate())
}

/**
 * The whole-day shift that puts a moon of `cycle` days `age` days into its cycle on the day
 * numbered `days` (see `moonPhaseAt`), from 0 to the cycle. Within half a day: shifts are whole
 * days. Aligning a moon on a day near the calendar's today keeps it right around then, even
 * when its cycle (in hundredths of a day) slowly drifts from the real one.
 */
export function alignedMoonShift(cycle: number, days: number, age: number): number {
  const shift = (((age - days) % cycle) + cycle) % cycle
  return Math.round(shift) % Math.ceil(cycle)
}
