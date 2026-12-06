import type { CalendarMonth } from "@@/models/CalendarMonth"
import { rpgColors } from "@@/models/Color"
import type { LeapRule } from "@@/models/LeapRule"
import { MOON_COLORS } from "@@/models/Moon"
import type { RPGDate } from "@@/models/Date"
import {
  fourSeasons,
  sampleContent,
  templateMoon,
  YEARLY,
  type SampleCategory,
  type SampleEvent
} from "./helpers"
import type { CalendarTemplate, TemplateLocale } from "./types"

/**
 * Bounds of a random calendar: different enough from ours to feel invented, close enough to
 * read at a glance
 */
export const RANDOM_LIMITS = {
  /** Regular months */
  months: [8, 14],
  /** Usual length of a month, which each month strays from by 2 days at most */
  monthDays: [24, 36],
  monthDaysSpread: 2,
  /** Blocks of festival days between months, and their days */
  festivals: [0, 2],
  festivalDays: [1, 5],
  /** Days of the week, when it has weeks */
  weekdays: [5, 10],
  moons: [1, 3],
  moonCycle: [14, 60],
  /** Years a leap rule adds a day every */
  leapEvery: [2, 6],
  /** The year today is in */
  year: [100, 1500]
} as const satisfies Record<string, number | readonly [number, number]>

/** Chances of a week, and of a leap day */
const WEEK_CHANCE = 0.8
const LEAP_CHANCE = 0.5

/**
 * Random numbers from a seed, in [0, 1), always the same ones for a seed (mulberry32): tests
 * get the same calendar each run
 */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Sounds the invented languages pick from */
const ONSETS = ["b", "d", "f", "g", "h", "k", "l", "m", "n", "p", "r", "s", "t", "v", "z"]
const CLUSTERS = ["th", "sh", "dr", "kr", "br", "gr", "tr", "ch", "vl", "st"]
const VOWELS = ["a", "e", "i", "o", "u", "ae", "ei", "ia", "ou", "y"]
const CODAS = ["n", "r", "s", "l", "th", "m", "x", "nd", "rn", "sk"]

/**
 * Draws from `random`, and pronounceable words of one invented language: a few sounds drawn
 * once, for names that sound alike. Each word is new (ignoring case), so months, weekdays and
 * moons never share a name.
 */
function inventedLanguage(random: () => number) {
  const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1))
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!
  /** `count` different items of `list` */
  const sample = <T>(list: readonly T[], count: number): T[] => {
    const rest = [...list]
    return Array.from(
      { length: count },
      () => rest.splice(Math.floor(random() * rest.length), 1)[0]!
    )
  }

  const simpleOnsets = sample(ONSETS, 7)
  const onsets = [...simpleOnsets, ...sample(CLUSTERS, 2)]
  const vowels = sample(VOWELS, 4)
  const codas = sample(CODAS, 3)
  /** Weekdays end alike, as days of the week often do */
  const weekdaySuffix = pick(onsets) + pick(vowels) + pick(codas)
  const used = new Set<string>()

  // Clusters ("kr", "th") only start words: "Krakrath" would be a mouthful
  const syllables = (count: number) =>
    Array.from(
      { length: count },
      (_, index) => pick(index ? simpleOnsets : onsets) + pick(vowels)
    ).join("")

  /** A new word of `count` syllables (2 or 3 when not given), maybe with a closing sound */
  function word(count = random() < 0.6 ? 2 : 3, suffix = random() < 0.5 ? pick(codas) : "") {
    for (let attempt = 0; ; attempt++) {
      // A word longer by a syllable each 20 attempts: there are always new ones
      const raw = syllables(count + Math.floor(attempt / 20)) + suffix
      const name = raw.charAt(0).toUpperCase() + raw.slice(1)
      if (!used.has(name.toLowerCase())) {
        used.add(name.toLowerCase())
        return name
      }
    }
  }

  return {
    int,
    pick,
    sample,
    word,
    weekday: () => word(1, weekdaySuffix)
  }
}

/** "de Vathorn", "d'Ithel": French elides "de" before a vowel or a mute h */
function deWord(word: string): string {
  return /^[aeiouyh]/i.test(word) ? `d'${word}` : `de ${word}`
}

/** "Calendar of Vathorn", "Calendrier d'Ithel" */
function calendarName(word: string, locale: TemplateLocale): string {
  return locale === "en" ? `Calendar of ${word}` : `Calendrier ${deWord(word)}`
}

/** "Age of Vathorn" (AV), "Âge d'Ithel" (ÂI) */
function eraName(word: string, locale: TemplateLocale): { name: string; acronym: string } {
  if (locale === "en") return { name: `Age of ${word}`, acronym: `A${word.charAt(0)}` }
  return { name: `Âge ${deWord(word)}`, acronym: `Â${word.charAt(0)}` }
}

const CATEGORIES = {
  festivals: { name: { en: "Festivals", fr: "Fêtes" }, color: "lime" },
  history: { name: { en: "History", fr: "Histoire" }, color: "amber" }
} satisfies Record<string, SampleCategory>

/** The seasons `fourSeasons` names, as the first day of one is written: "of spring", "du printemps" */
const OF_SEASON: Record<TemplateLocale, string[]> = {
  en: ["of spring", "of summer", "of autumn", "of winter"],
  fr: ["du printemps", "de l'été", "de l'automne", "de l'hiver"]
}

/**
 * A calendar invented on the spot, in bounds that keep it readable (`RANDOM_LIMITS`): months of
 * similar lengths, maybe a festival or two between them, maybe a leap day, a week most of the
 * time, four seasons a quarter of the year apart, one to three moons, and an era. Its names come
 * from one invented language, its season names from the user's. So do its sample events: a New
 * Year, festivals on the festival days, the seasons' first days and a moon, and a few days of
 * history between the era's start and today.
 */
export const randomTemplate: CalendarTemplate = {
  id: "random",
  name: { en: "Random calendar", fr: "Calendrier aléatoire" },
  setting: { en: "Somewhat chaotic", fr: "Légèrement chaotique" },
  keywords: ["random", "aléatoire", "surprise", "generate", "générer", "invent", "inventer"],
  summary: {
    en: "Months, weeks, seasons and moons invented each time",
    fr: "Mois, semaines, saisons et lunes inventés à chaque fois"
  },
  build({ locale, random }) {
    const { int, pick, sample, word, weekday } = inventedLanguage(random)
    const limits = RANDOM_LIMITS

    // Regular months, then festivals slipped in after some of them (never two in a row)
    const monthCount = int(...limits.months)
    const usualDays = int(...limits.monthDays)
    const regular = Array.from({ length: monthCount }, () => ({
      name: word(),
      days: usualDays + int(-limits.monthDaysSpread, limits.monthDaysSpread)
    }))
    const monthIndices = regular.map((_, index) => index)
    const festivalAfter = new Set(sample(monthIndices, int(...limits.festivals)))

    const hasWeeks = random() < WEEK_CHANCE
    const months: CalendarMonth[] = []
    regular.forEach((month, index) => {
      months.push({ ...month, position: months.length })
      if (festivalAfter.has(index)) {
        months.push({
          name: word(),
          days: int(...limits.festivalDays),
          position: months.length,
          kind: "extra",
          // Outside the week, as festivals often are; without weeks, it makes no difference
          inWeek: !hasWeeks
        })
      }
    })
    const regularIndices = months.flatMap((month, index) => (month.kind ? [] : [index]))

    // A leap day for a month or a festival, every few years
    const leapRules: LeapRule[] =
      random() < LEAP_CHANCE
        ? [
            {
              month: int(0, months.length - 1),
              days: 1,
              every: int(...limits.leapEvery),
              offset: 0
            }
          ]
        : []

    // Seasons start in regular months a quarter of the year apart, from any of them
    const firstSeason = int(0, monthCount - 1)
    const seasonStarts = [0, 1, 2, 3].map((quarter) => {
      const month =
        regularIndices[(firstSeason + Math.round((quarter * monthCount) / 4)) % monthCount]!
      return { month, day: int(1, 10) }
    })

    const moonCount = int(...limits.moons)
    const moonColors = [...MOON_COLORS]
    const moons = Array.from({ length: moonCount }, () => {
      const cycle = int(...limits.moonCycle)
      const [color, shadowColor] = moonColors.splice(int(0, moonColors.length - 1), 1)[0]!
      return templateMoon({ name: word(), cycle, shift: int(0, cycle - 1), color, shadowColor })
    })

    const todayMonth = pick(regularIndices)
    const today = {
      day: int(1, months[todayMonth]!.days),
      month: todayMonth,
      year: int(...limits.year)
    }

    const colors = rpgColors.filter((color) => color !== "black" && color !== "white")
    // Drawn in this order since the first version: a seed still invents the same calendar
    const name = calendarName(word(), locale)
    const color = pick(colors)
    const weekdays = hasWeeks
      ? Array.from({ length: int(...limits.weekdays) }, () => weekday())
      : []
    const era = eraName(word(), locale)

    /** A day of a regular month in `year`, at least `room` days before the month ends */
    const someDay = (year: number, room = 0): RPGDate => {
      const month = pick(regularIndices)
      return { day: int(1, months[month]!.days - room), month, year }
    }
    const later = (date: RPGDate, days: number): RPGDate => ({ ...date, day: date.day + days })
    // Days of history, in order, before today
    const yearBetween = (from: number, to: number) =>
      int(Math.round(today.year * from), Math.round(today.year * to) - 1)
    const warStart = someDay(yearBetween(0.2, 0.5), 9)
    const war = word()
    const king = word()
    const moonName = moons[0]!.name

    const events: SampleEvent<keyof typeof CATEGORIES>[] = [
      {
        title: { en: "New Year's Day", fr: "Jour de l'an" },
        description: {
          en: "The first day of the year: people wish each other luck.",
          fr: "Le premier jour de l'année : on se souhaite bonne chance."
        },
        startDate: { day: 1, month: 0, year: 1 },
        repeat: YEARLY,
        category: "festivals"
      },
      // The festival days, all of them
      ...months.flatMap((month, index) =>
        month.kind === "extra"
          ? [
              {
                title: month.name,
                description: {
                  en: "Days outside the months, given over to celebration.",
                  fr: "Des jours hors des mois, consacrés aux réjouissances."
                },
                startDate: { day: 1, month: index, year: 1 },
                endDate: month.days > 1 ? { day: month.days, month: index, year: 1 } : undefined,
                repeat: YEARLY,
                category: "festivals" as const
              }
            ]
          : []
      ),
      // A feast on the first day of each season
      ...seasonStarts.map(({ month, day }, season) => {
        const feast = word()
        return {
          title: { en: `Feast of ${feast}`, fr: `Fête ${deWord(feast)}` },
          description: {
            en: `The first day ${OF_SEASON.en[season]}, welcomed with a feast.`,
            fr: `Le premier jour ${OF_SEASON.fr[season]}, accueilli par un festin.`
          },
          startDate: { day, month, year: 1 },
          repeat: YEARLY,
          category: "festivals" as const
        }
      }),
      {
        title: { en: `Night of ${moonName}`, fr: `Nuit ${deWord(moonName)}` },
        description: {
          en: `A night of songs and lanterns, in honour of the moon ${moonName}.`,
          fr: `Une nuit de chants et de lanternes, en l'honneur de la lune ${moonName}.`
        },
        startDate: someDay(1),
        repeat: YEARLY,
        category: "festivals"
      },
      {
        title: { en: `The ${era.name} begins`, fr: `Début de l'${era.name}` },
        description: {
          en: "Year 1: years are counted from this day.",
          fr: "An 1 : les années se comptent depuis ce jour."
        },
        startDate: { day: 1, month: 0, year: 1 },
        category: "history"
      },
      {
        title: { en: `War of ${war}`, fr: `Guerre ${deWord(war)}` },
        description: {
          en: "A short and bloody war, still remembered in songs.",
          fr: "Une guerre brève et sanglante, dont les chansons se souviennent encore."
        },
        location: word(),
        startDate: warStart,
        endDate: later(warStart, int(2, 8)),
        category: "history"
      },
      {
        title: { en: `Coronation of ${king}`, fr: `Sacre ${deWord(king)}` },
        description: {
          en: `${king}'s reign begins, and lasts a generation.`,
          fr: `Le règne ${deWord(king)} commence, pour une génération.`
        },
        startDate: someDay(yearBetween(0.5, 0.8)),
        category: "history"
      },
      {
        title: { en: "Great comet", fr: "Grande comète" },
        description: {
          en: "A comet crosses the sky for nights on end. Some saw it as an omen.",
          fr: "Une comète traverse le ciel des nuits durant. Certains y ont vu un présage."
        },
        startDate: someDay(yearBetween(0.8, 1)),
        category: "history"
      }
    ]

    return {
      name,
      color,
      state: "draft",
      today,
      months,
      weekdays,
      weekStart: 0,
      leapRules,
      seasons: fourSeasons(locale, seasonStarts),
      eras: [
        {
          ...era,
          start: { day: 1, month: 0, year: 1 },
          resetYears: false,
          endsYear: false
        }
      ],
      ...sampleContent(locale, today, CATEGORIES, events),
      moons
    }
  }
}
