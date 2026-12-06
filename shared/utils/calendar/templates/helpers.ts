import type { EventRepeat } from "@@/models/CalendarEvent"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGColor } from "@@/models/Color"
import type { RPGDate } from "@@/models/Date"
import { MOON_DEFAULT_COLOR, MOON_DEFAULT_SHADOW_COLOR, type Moon } from "@@/models/Moon"
import type { Season, SeasonStart } from "@@/models/Season"
import type { Localized, TemplateCalendar, TemplateLocale } from "./types"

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

/** Spring, summer, autumn and winter, starting on the four days given, in that order */
export function fourSeasons(locale: TemplateLocale, starts: SeasonStart[]): Season[] {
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

/** A text in each language, or the same in all of them: a setting's names stay as they are */
export type TemplateText = string | Localized

/** `text` in `locale` */
export function textIn(text: TemplateText, locale: TemplateLocale): string {
  return typeof text === "string" ? text : text[locale]
}

/** A category of a template's sample content */
export interface SampleCategory {
  name: TemplateText
  color: RPGColor
  hidden?: boolean
}

/**
 * A sample event, in the category of key `Key`. Its description is a paragraph of plain text,
 * which the calendar stores as HTML.
 */
export interface SampleEvent<Key extends string> {
  title: TemplateText
  description?: TemplateText
  location?: TemplateText
  startDate: RPGDate
  endDate?: RPGDate
  repeat?: EventRepeat
  hidden?: boolean
  category?: Key
}

/** The repeat of a yearly holiday, from its start date on */
export const YEARLY: EventRepeat = { unit: "year", every: 1 }

/** The GM's private category, which every template adds */
const GM_NOTES: SampleCategory = {
  name: { en: "GM notes", fr: "Notes du MJ" },
  color: "black",
  hidden: true
}

/** The first session of the campaign, on the calendar's today, in the GM's private category */
const FIRST_SESSION: Omit<SampleEvent<string>, "startDate"> = {
  title: { en: "Session 1", fr: "Séance 1" },
  description: {
    en: "The first session of your campaign. This event and its category are private: no one else sees them, which makes them a good place for your notes.",
    fr: "La première séance de votre campagne. Cet évènement et sa catégorie sont privés : personne d'autre que vous ne les voit, de quoi y garder vos notes."
  },
  hidden: true
}

/**
 * A template's sample categories and events, in the user's language: categories by key (in
 * the order given), events pointing to them by key. Every template also gets the GM's private
 * notes: a hidden category, holding a private first session on `today`.
 */
export function sampleContent<Key extends string>(
  locale: TemplateLocale,
  today: RPGDate,
  categories: Record<Key, SampleCategory>,
  events: SampleEvent<Key>[]
): Pick<TemplateCalendar, "categories" | "events"> {
  const keys = Object.keys(categories) as Key[]
  const allCategories = [...keys.map((key) => categories[key]), GM_NOTES]
  const allEvents: SampleEvent<Key | "gmNotes">[] = [
    ...events,
    { ...FIRST_SESSION, startDate: today, category: "gmNotes" }
  ]
  const indexOf = (key: Key | "gmNotes") =>
    key === "gmNotes" ? keys.length : keys.indexOf(key as Key)

  return {
    categories: allCategories.map((category) => ({
      name: textIn(category.name, locale),
      color: category.color,
      hidden: category.hidden ?? false
    })),
    events: allEvents.map((event) => ({
      title: textIn(event.title, locale),
      description: event.description ? `<p>${textIn(event.description, locale)}</p>` : null,
      location: event.location ? textIn(event.location, locale) : null,
      startDate: event.startDate,
      endDate: event.endDate ?? null,
      hidden: event.hidden ?? false,
      repeat: event.repeat ?? null,
      category: event.category ? indexOf(event.category) : null
    }))
  }
}
