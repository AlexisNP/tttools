import { daysToRPGDate, weekStartFromToday } from "../days"
import { calendarFrame } from "../frame"
import {
  alignedMoonShift,
  fourSeasons,
  gregorianDays,
  localGregorianDays,
  monthList,
  templateMoon
} from "./helpers"
import type { CalendarTemplate, TemplateLocale } from "./types"

const MONTH_NAMES: Record<TemplateLocale, string[]> = {
  en: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December"
  ],
  fr: [
    "Janvier",
    "Février",
    "Mars",
    "Avril",
    "Mai",
    "Juin",
    "Juillet",
    "Août",
    "Septembre",
    "Octobre",
    "Novembre",
    "Décembre"
  ]
}
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

/** Monday first, as ISO 8601 (and France) count them */
const WEEKDAYS: Record<TemplateLocale, string[]> = {
  en: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  fr: ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"]
}

/** Mean days from a new moon to the next */
const SYNODIC_MONTH = 29.530588853
/** A new moon: 6 January 2000 at 18:14 UTC, in days (see `gregorianDays`) */
const REFERENCE_NEW_MOON = gregorianDays(2000, 0, 6) + (18 + 14 / 60) / 24

/**
 * Our calendar, with its leap years (every 4 years but centuries, every 400 years) counted from
 * year 0 as astronomers do: day numbers, weekdays and the Moon match the real ones. It starts
 * today, where the user is, and its Moon is aligned on the real one around today.
 */
export const gregorian: CalendarTemplate = {
  id: "gregorian",
  name: { en: "Gregorian calendar", fr: "Calendrier grégorien" },
  setting: { en: "Our world", fr: "Notre monde" },
  keywords: ["real", "réel", "earth", "terre", "standard"],
  build({ locale, now }) {
    const months = monthList(
      MONTH_NAMES[locale].map((name, index) => ({ name, days: MONTH_DAYS[index]! }))
    )
    const leapRules = [
      { month: 1, days: 1, every: 4, offset: 0 },
      { month: 1, days: -1, every: 100, offset: 0 },
      { month: 1, days: 1, every: 400, offset: 0 }
    ]
    const frame = calendarFrame(months, leapRules)

    const days = localGregorianDays(now)
    const today = daysToRPGDate(days, frame)
    // getDay() counts from Sunday
    const weekStart = weekStartFromToday(today, (now.getDay() + 6) % 7, frame, 7)

    // The Moon's age at noon today, from a known new moon
    const age = (days + 0.5 - REFERENCE_NEW_MOON) % SYNODIC_MONTH
    const cycle = Math.round(SYNODIC_MONTH * 100) / 100

    return {
      name: gregorian.name[locale],
      color: "sky",
      state: "draft",
      today,
      months,
      weekdays: WEEKDAYS[locale],
      weekStart,
      leapRules,
      // Their usual days in the northern hemisphere
      seasons: fourSeasons(locale, [
        { month: 2, day: 20 },
        { month: 5, day: 21 },
        { month: 8, day: 22 },
        { month: 11, day: 21 }
      ]),
      eras: [],
      categories: [],
      moons: [
        templateMoon({
          name: locale === "fr" ? "Lune" : "Moon",
          cycle,
          shift: alignedMoonShift(cycle, days, age)
        })
      ]
    }
  }
}
