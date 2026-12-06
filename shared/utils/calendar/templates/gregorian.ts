import { daysToRPGDate, weekStartFromToday } from "../days"
import { calendarFrame } from "../frame"
import {
  alignedMoonShift,
  fourSeasons,
  gregorianDays,
  localGregorianDays,
  monthList,
  sampleContent,
  templateMoon,
  YEARLY,
  type SampleCategory,
  type SampleEvent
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

/** A day as we write it, month from 1 */
const on = (year: number, month: number, day: number) => ({ day, month: month - 1, year })

const CATEGORIES = {
  holidays: { name: { en: "Holidays", fr: "Fêtes" }, color: "lime" },
  history: { name: { en: "History", fr: "Histoire" }, color: "amber" },
  sky: { name: { en: "Sky", fr: "Ciel" }, color: "indigo" }
} satisfies Record<string, SampleCategory>

/**
 * Holidays kept around the world, a few well-known days of history and of the sky. All after
 * 1582: earlier dates were written in the Julian calendar, days apart from this one.
 */
const EVENTS: SampleEvent<keyof typeof CATEGORIES>[] = [
  {
    title: { en: "New Year's Day", fr: "Jour de l'an" },
    description: {
      en: "The first day of the year, often greeted with fireworks at midnight and good resolutions in the morning.",
      fr: "Le premier jour de l'année, souvent accueilli par des feux d'artifice à minuit et de bonnes résolutions au réveil."
    },
    startDate: on(1583, 1, 1),
    repeat: YEARLY,
    category: "holidays"
  },
  {
    title: { en: "International Women's Day", fr: "Journée internationale des droits des femmes" },
    description: {
      en: "A day for women's rights, celebrated by the United Nations since 1975.",
      fr: "Une journée pour les droits des femmes, célébrée par les Nations unies depuis 1975."
    },
    startDate: on(1975, 3, 8),
    repeat: YEARLY,
    category: "holidays"
  },
  {
    title: { en: "Earth Day", fr: "Jour de la Terre" },
    description: {
      en: "First held in the United States in 1970, now a day for the environment around the world.",
      fr: "Organisé pour la première fois aux États-Unis en 1970, c'est aujourd'hui une journée pour l'environnement dans le monde entier."
    },
    startDate: on(1970, 4, 22),
    repeat: YEARLY,
    category: "holidays"
  },
  {
    title: { en: "International Workers' Day", fr: "Fête du Travail" },
    description: {
      en: "Workers march for their rights on this day, in many countries since 1890.",
      fr: "On défile pour les droits des travailleurs ce jour-là, dans de nombreux pays depuis 1890."
    },
    startDate: on(1890, 5, 1),
    repeat: YEARLY,
    category: "holidays"
  },
  {
    title: { en: "Human Rights Day", fr: "Journée des droits de l'homme" },
    description: {
      en: "The anniversary of the Universal Declaration of Human Rights, adopted by the United Nations on 10 December 1948.",
      fr: "L'anniversaire de la Déclaration universelle des droits de l'homme, adoptée par les Nations unies le 10 décembre 1948."
    },
    startDate: on(1950, 12, 10),
    repeat: YEARLY,
    category: "holidays"
  },
  {
    title: { en: "Christmas", fr: "Noël" },
    description: {
      en: "The Christian feast of the birth of Jesus, first recorded in Rome in 336, and a family holiday for many.",
      fr: "La fête chrétienne de la naissance de Jésus, attestée à Rome dès 336, et une fête de famille pour beaucoup."
    },
    startDate: on(1583, 12, 25),
    repeat: YEARLY,
    category: "holidays"
  },
  {
    title: { en: "Gregorian calendar adopted", fr: "Adoption du calendrier grégorien" },
    description: {
      en: "Pope Gregory XIII's calendar replaces the Julian one in a few Catholic countries: the day after 4 October is 15 October.",
      fr: "Le calendrier du pape Grégoire XIII remplace le julien dans quelques pays catholiques : le lendemain du 4 octobre est le 15 octobre."
    },
    startDate: on(1582, 10, 15),
    category: "history"
  },
  {
    title: { en: "Storming of the Bastille", fr: "Prise de la Bastille" },
    description: {
      en: "Parisians take the royal fortress, a prison: the French Revolution has begun.",
      fr: "Les Parisiens s'emparent de la forteresse royale, une prison : la Révolution française commence."
    },
    location: "Paris",
    startDate: on(1789, 7, 14),
    category: "history"
  },
  {
    title: { en: "First powered flight", fr: "Premier vol motorisé" },
    description: {
      en: "Orville Wright flies 37 metres in 12 seconds, in a plane he built with his brother Wilbur.",
      fr: "Orville Wright parcourt 37 mètres en 12 secondes, dans un avion construit avec son frère Wilbur."
    },
    location: "Kitty Hawk",
    startDate: on(1903, 12, 17),
    category: "history"
  },
  {
    title: { en: "End of the war in Europe", fr: "Fin de la guerre en Europe" },
    description: {
      en: "Germany's surrender takes effect: the Second World War is over in Europe.",
      fr: "La capitulation de l'Allemagne entre en vigueur : la Seconde Guerre mondiale est finie en Europe."
    },
    startDate: on(1945, 5, 8),
    category: "history"
  },
  {
    title: "Apollo 11",
    description: {
      en: "Three astronauts fly to the Moon and back. Neil Armstrong and Buzz Aldrin land on it on 20 July.",
      fr: "Trois astronautes vont sur la Lune et en reviennent. Neil Armstrong et Buzz Aldrin s'y posent le 20 juillet."
    },
    location: { en: "Sea of Tranquillity", fr: "Mer de la Tranquillité" },
    startDate: on(1969, 7, 16),
    endDate: on(1969, 7, 24),
    category: "history"
  },
  {
    title: { en: "Fall of the Berlin Wall", fr: "Chute du mur de Berlin" },
    description: {
      en: "The border opens, and Berliners start taking down the wall that had split their city for 28 years.",
      fr: "La frontière s'ouvre, et les Berlinois commencent à abattre le mur qui coupait leur ville depuis 28 ans."
    },
    location: "Berlin",
    startDate: on(1989, 11, 9),
    category: "history"
  },
  {
    title: { en: "Halley's Comet", fr: "Comète de Halley" },
    description: {
      en: "The comet passes closest to the Sun, as it does every 75 years or so.",
      fr: "La comète passe au plus près du Soleil, comme tous les 75 ans environ."
    },
    startDate: on(1986, 2, 9),
    category: "sky"
  },
  {
    title: { en: "Total solar eclipse", fr: "Éclipse totale de Soleil" },
    description: {
      en: "The Moon hides the Sun over Greenland, Iceland and Spain.",
      fr: "La Lune cache le Soleil au-dessus du Groenland, de l'Islande et de l'Espagne."
    },
    startDate: on(2026, 8, 12),
    category: "sky"
  },
  {
    title: { en: "Total solar eclipse", fr: "Éclipse totale de Soleil" },
    description: {
      en: "Over six minutes of darkness in places, from Spain and North Africa to Egypt.",
      fr: "Plus de six minutes d'obscurité par endroits, de l'Espagne et l'Afrique du Nord à l'Égypte."
    },
    startDate: on(2027, 8, 2),
    category: "sky"
  },
  {
    title: { en: "Halley's Comet returns", fr: "Retour de la comète de Halley" },
    description: {
      en: "Its next closest pass to the Sun, as astronomers predict it.",
      fr: "Son prochain passage au plus près du Soleil, selon les prévisions des astronomes."
    },
    startDate: on(2061, 7, 28),
    category: "sky"
  }
]

/**
 * Our calendar, with its leap years (every 4 years but centuries, every 400 years) counted from
 * year 0 as astronomers do: day numbers, weekdays and the Moon match the real ones. It starts
 * today, where the user is, and its Moon is aligned on the real one around today.
 * Its sample events are holidays, and days of history and of the sky.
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
      ...sampleContent(locale, today, CATEGORIES, EVENTS),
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
