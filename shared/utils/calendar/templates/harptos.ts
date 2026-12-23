import { rpgDateToDays } from "../days"
import { calendarFrame } from "../frame"
import {
  alignedMoonShift,
  fourSeasons,
  monthList,
  sampleContent,
  templateMoon,
  textIn,
  YEARLY,
  type SampleCategory,
  type SampleEvent,
  type TemplateText
} from "./helpers"
import type { CalendarTemplate, TemplateLocale } from "./types"

/** Tenday days have no names in the Realms: they are counted */
const TENDAY: Record<TemplateLocale, string[]> = {
  en: [
    "First day",
    "Second day",
    "Third day",
    "Fourth day",
    "Fifth day",
    "Sixth day",
    "Seventh day",
    "Eighth day",
    "Ninth day",
    "Tenth day"
  ],
  fr: [
    "Premier jour",
    "Deuxième jour",
    "Troisième jour",
    "Quatrième jour",
    "Cinquième jour",
    "Sixième jour",
    "Septième jour",
    "Huitième jour",
    "Neuvième jour",
    "Dixième jour"
  ]
}

/**
 * Months and festivals, by the names of the French books where they have one of their own (Le
 * Monde des Royaumes Oubliés)
 */
const MONTHS: { name: TemplateText; days: number; extra?: boolean }[] = [
  { name: { en: "Hammer", fr: "Martel" }, days: 30 },
  { name: { en: "Midwinter", fr: "Hiver fatal" }, days: 1, extra: true },
  { name: "Alturiak", days: 30 },
  { name: "Ches", days: 30 },
  { name: "Tarsakh", days: 30 },
  { name: { en: "Greengrass", fr: "Herbeverte" }, days: 1, extra: true },
  { name: "Mirtul", days: 30 },
  { name: "Kythorn", days: 30 },
  { name: { en: "Flamerule", fr: "Flammerige" }, days: 30 },
  { name: { en: "Midsummer", fr: "Longue nuit" }, days: 1, extra: true },
  { name: { en: "Shieldmeet", fr: "Rencontre des boucliers" }, days: 0, extra: true },
  { name: { en: "Eleasis", fr: "Eléasis" }, days: 30 },
  { name: { en: "Eleint", fr: "Eleinte" }, days: 30 },
  { name: { en: "Highharvestide", fr: "Grandes moissons" }, days: 1, extra: true },
  { name: "Marpenoth", days: 30 },
  { name: "Uktar", days: 30 },
  { name: { en: "Feast of the Moon", fr: "Fête de la lune" }, days: 1, extra: true },
  { name: { en: "Nightal", fr: "Nuiteuse" }, days: 30 }
]

/** Selûne's cycle: 30 days and 10.5 hours, 48 cycles every 4 years */
const SELUNE_CYCLE = 30.44
/** Index of Shieldmeet, the leap festival, in the months below */
const SHIELDMEET = 10

const CATEGORIES = {
  festivals: { name: { en: "Festivals", fr: "Fêtes" }, color: "yellow" },
  sky: { name: { en: "Sky", fr: "Ciel" }, color: "indigo" },
  elven: { name: { en: "Elven holidays", fr: "Fêtes elfiques" }, color: "emerald" }
} satisfies Record<string, SampleCategory>

/**
 * The festivals between months, kept since the calendar's first year, the equinoxes and
 * solstices, and a few elven holidays, under their English names
 */
const EVENTS: SampleEvent<keyof typeof CATEGORIES>[] = [
  {
    title: { en: "Midwinter", fr: "Hiver fatal" },
    description: {
      en: "A holiday to make and renew alliances, as the long cold days begin.",
      fr: "Un jour férié pour nouer et renouveler les alliances, au début des longues journées de froid."
    },
    startDate: { day: 1, month: 1, year: 1 },
    repeat: YEARLY,
    category: "festivals"
  },
  {
    title: { en: "Greengrass", fr: "Herbeverte" },
    description: {
      en: "The first day of spring in the calendar. The first flowers of the year come out.",
      fr: "Le premier jour du printemps. Les premières fleurs de l'année sont de sortie."
    },
    startDate: { day: 1, month: 5, year: 1 },
    repeat: YEARLY,
    category: "festivals"
  },
  {
    title: { en: "Midsummer", fr: "La Longue nuit" },
    description: {
      en: "A night of feasting, music and love, blessed by the gods.",
      fr: "Une nuit de fête, de musique et d'amour, bénie par les dieux."
    },
    startDate: { day: 1, month: 9, year: 1 },
    repeat: YEARLY,
    category: "festivals"
  },
  {
    title: { en: "Shieldmeet", fr: "La Rencontre des boucliers" },
    description: {
      en: "A day of alliances and tournaments, held every four years on the day after Midsummer. It was taken from the elves' Cinnaelos'Cor in 20 DR.",
      fr: "Un jour d'alliances et de tournois, tous les quatre ans au lendemain de la Longue Nuit. Il a été repris du Cinnaelos Cor des elfes en 20 CV."
    },
    startDate: { day: 1, month: SHIELDMEET, year: 20 },
    repeat: { unit: "year", every: 4 },
    category: "festivals"
  },
  {
    title: { en: "Highharvestide", fr: "Les Grandes moissons" },
    description: {
      en: "Autumn comes with the harvest in. It is a day of feasts, and of setting out on long journeys.",
      fr: "L'automne arrive avec les récoltes rentrées. C'est un jour de festins, et de départ pour les grands voyages."
    },
    startDate: { day: 1, month: 13, year: 1 },
    repeat: YEARLY,
    category: "festivals"
  },
  {
    title: { en: "Feast of the Moon", fr: "La Fête de la lune" },
    description: {
      en: "Winter comes, and the dead are honoured with the tales of their deeds.",
      fr: "L'hiver arrive, et l'on honore les morts en racontant leurs exploits."
    },
    startDate: { day: 1, month: 16, year: 1 },
    repeat: YEARLY,
    category: "festivals"
  },
  {
    title: { en: "Spring Equinox", fr: "Équinoxe de printemps" },
    description: {
      en: "Day and night last as long as each other, and the days start winning.",
      fr: "Le jour et la nuit durent autant l'un que l'autre, puis les jours l'emportent."
    },
    startDate: { day: 19, month: 3, year: 1 },
    repeat: YEARLY,
    category: "sky"
  },
  {
    title: { en: "Summer Solstice", fr: "Solstice d'été" },
    description: {
      en: "The longest day of the year.",
      fr: "Le jour le plus long de l'année."
    },
    startDate: { day: 20, month: 7, year: 1 },
    repeat: YEARLY,
    category: "sky"
  },
  {
    title: { en: "Autumn Equinox", fr: "Équinoxe d'automne" },
    description: {
      en: "Day and night last as long as each other, and the nights start winning.",
      fr: "Le jour et la nuit durent autant l'un que l'autre, puis les nuits l'emportent."
    },
    startDate: { day: 21, month: 12, year: 1 },
    repeat: YEARLY,
    category: "sky"
  },
  {
    title: { en: "Winter Solstice", fr: "Solstice d'hiver" },
    description: {
      en: "The longest night of the year.",
      fr: "La nuit la plus longue de l'année."
    },
    startDate: { day: 20, month: 17, year: 1 },
    repeat: YEARLY,
    category: "sky"
  },
  {
    title: "Memory of the Slaughter",
    description: {
      en: "The followers of Shevarash, the elven god of vengeance, mourn the elves the drow slew.",
      fr: "Les fidèles de Shevarash, dieu elfe de la vengeance, pleurent les elfes massacrés par les drows."
    },
    // From the last day of Hammer to the first of Alturiak, Midwinter included
    startDate: { day: 30, month: 0, year: 1 },
    endDate: { day: 1, month: 2, year: 1 },
    repeat: YEARLY,
    category: "elven"
  },
  {
    title: "Springrite",
    description: {
      en: "A week of elven festivities from the spring equinox, given over to romance.",
      fr: "Une semaine de festivités elfiques dès l'équinoxe de printemps, consacrée aux amours."
    },
    startDate: { day: 19, month: 3, year: 1 },
    endDate: { day: 26, month: 3, year: 1 },
    repeat: YEARLY,
    category: "elven"
  },
  {
    title: "Agelong",
    description: {
      en: "The elves celebrate Corellon Larethian, their creator, on the summer solstice.",
      fr: "Les elfes célèbrent Corellon Larethian, leur créateur, au solstice d'été."
    },
    startDate: { day: 20, month: 7, year: 1 },
    repeat: YEARLY,
    category: "elven"
  }
]

/**
 * The calendar of Harptos (Forgotten Realms): 12 months of three tendays, and festival days
 * between some of them, outside the tendays. Shieldmeet, after Midsummer, only comes every 4
 * years. Years are counted Dale Reckoning, from 1492 DR (the 5th edition's present). Selûne is
 * full at midnight on 1 Hammer 1372 DR, and so on 1 Hammer 1492 DR, 120 years (1,440 cycles)
 * later. In French, its months, festivals, years and moon take the French books' names.
 */
export const harptos: CalendarTemplate = {
  id: "harptos",
  name: { en: "Calendar of Harptos", fr: "Calendrier de Harptos" },
  setting: { en: "Forgotten Realms", fr: "Royaumes Oubliés" },
  keywords: ["faerûn", "faerun", "toril", "dungeons & dragons", "d&d", "tenday", "décade"],
  build({ locale }) {
    const months = monthList(
      MONTHS.map(({ name, ...month }) => ({ ...month, name: textIn(name, locale) }))
    )
    const leapRules = [{ month: SHIELDMEET, days: 1, every: 4, offset: 0 }]
    const today = { day: 1, month: 0, year: 1492 }
    const days = rpgDateToDays(today, calendarFrame(months, leapRules))

    return {
      name: harptos.name[locale],
      color: "amber",
      state: "draft",
      today,
      months,
      weekdays: TENDAY[locale],
      weekStart: 0,
      leapRules,
      // Spring equinox, summer solstice, autumn equinox, winter solstice
      seasons: fourSeasons(locale, [
        { month: 3, day: 19 },
        { month: 7, day: 20 },
        { month: 12, day: 21 },
        { month: 17, day: 20 }
      ]),
      eras: [
        {
          ...(locale === "fr"
            ? { name: "Calendrier des Vaux", acronym: "CV" }
            : { name: "Dalereckoning", acronym: "DR" }),
          start: { day: 1, month: 0, year: 1 },
          resetYears: false,
          endsYear: false
        }
      ],
      ...sampleContent(locale, today, CATEGORIES, EVENTS),
      moons: [
        templateMoon({
          name: locale === "fr" ? "Séluné" : "Selûne",
          cycle: SELUNE_CYCLE,
          // Full at midnight as today starts: half a cycle in
          shift: alignedMoonShift(SELUNE_CYCLE, days, SELUNE_CYCLE / 2),
          color: "#f1f5f9",
          shadowColor: "#1e293b"
        })
      ]
    }
  }
}
