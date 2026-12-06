import {
  fourSeasons,
  monthList,
  sampleContent,
  templateMoon,
  YEARLY,
  type SampleCategory,
  type SampleEvent
} from "./helpers"
import type { CalendarTemplate } from "./types"

/** Ruidus has no known cycle: each calendar draws one, in days */
export const RUIDUS_CYCLE_MIN = 120
export const RUIDUS_CYCLE_MAX = 240

const CATEGORIES = {
  holyDays: { name: { en: "Holy days", fr: "Jours saints" }, color: "amber" },
  seasons: { name: { en: "Seasons", fr: "Saisons" }, color: "green" },
  festivals: { name: { en: "Festivals", fr: "Fêtes" }, color: "sky" }
} satisfies Record<string, SampleCategory>

/** A holiday every year from the era's first, on `day` of month `month` (from 0) */
const holiday = (day: number, month: number) => ({
  startDate: { day, month, year: 0 },
  repeat: YEARLY
})

/**
 * The holidays whose celebrations the sources describe: the gods' holy days, the first days of
 * the seasons, and two winter festivals. Their names stay in English: the French books'
 * translations are not in the sources.
 */
const EVENTS: SampleEvent<keyof typeof CATEGORIES>[] = [
  {
    title: "New Dawn",
    description: {
      en: "The first day of the year, holy to Avandra, the Changebringer. Emon greets it with a midnight feast and a play about the year gone by.",
      fr: "Le premier jour de l'année, jour saint d'Avandra. Emon l'accueille par un festin à minuit et une pièce sur l'année écoulée."
    },
    ...holiday(1, 0),
    category: "holyDays"
  },
  {
    title: "Day of Challenging",
    description: {
      en: "Kord's holy day: crowds fill the Stormlord's temples to cheer on the champions of the Godsbrawl.",
      fr: "Jour saint de Kord : la foule envahit ses temples pour encourager les champions du Godsbrawl."
    },
    ...holiday(7, 1),
    category: "holyDays"
  },
  {
    title: "Renewal Festival",
    description: {
      en: "The first day of spring, with fresh food, music and games.",
      fr: "Le premier jour du printemps, avec des mets frais, de la musique et des jeux."
    },
    ...holiday(13, 2),
    category: "seasons"
  },
  {
    title: "Wild's Grandeur",
    description: {
      en: "Melora's holy day, at the height of spring: people journey to a place of great natural beauty, or plant trees.",
      fr: "Jour saint de Melora, au cœur du printemps : on part admirer un lieu d'une grande beauté naturelle, ou l'on plante des arbres."
    },
    ...holiday(20, 2),
    category: "holyDays"
  },
  {
    title: "Deep Solace",
    description: {
      en: "Moradin's holy day: the devout meditate alone on family, while dwarven cities feast and drink all day.",
      fr: "Jour saint de Moradin : les fidèles méditent seuls sur la famille, tandis que les cités naines festoient et boivent toute la journée."
    },
    ...holiday(8, 4),
    category: "holyDays"
  },
  {
    title: "Zenith",
    description: {
      en: "Summer begins at high noon, with games, displays of magic and fireworks.",
      fr: "L'été commence à midi pile, avec des jeux, des démonstrations de magie et des feux d'artifice."
    },
    ...holiday(26, 4),
    category: "seasons"
  },
  {
    title: "Elvendawn",
    description: {
      en: "Also called Midsummer. Corellon's holy day marks the elves' first coming from the Feywild: in Syngorn, small doors open onto it.",
      fr: "Aussi appelé Midsummer. Le jour saint de Corellon rappelle la première venue des elfes depuis la Féerie : à Syngorn, de petites portes s'ouvrent sur elle."
    },
    ...holiday(20, 5),
    category: "holyDays"
  },
  {
    title: "Highsummer",
    description: {
      en: "Pelor's holy day, at the height of summer. Emon gives gifts and feasts for a whole week.",
      fr: "Jour saint de Pelor, au cœur de l'été. Emon offre des cadeaux et festoie toute une semaine."
    },
    ...holiday(15, 6),
    // Emon's week of celebrations
    endDate: { day: 21, month: 6, year: 0 },
    category: "holyDays"
  },
  {
    title: "Harvest's Close",
    description: {
      en: "Autumn begins: feasts in the countryside, carnivals in the cities.",
      fr: "L'automne commence : festins dans les campagnes, carnavals dans les villes."
    },
    ...holiday(3, 7),
    category: "seasons"
  },
  {
    title: "Civilization's Dawn",
    description: {
      en: "Erathis's holy day, at the height of autumn: Emon lights a great bonfire in each neighbourhood, to dance and give gifts around.",
      fr: "Jour saint d'Érathis, au cœur de l'automne : Emon allume un grand feu de joie dans chaque quartier, où l'on danse et échange des cadeaux."
    },
    ...holiday(22, 8),
    category: "holyDays"
  },
  {
    title: "Night of Ascension",
    description: {
      en: "The Raven Queen's holy day, for her rise to godhood: her followers honour the dead with cheer rather than grief.",
      fr: "Jour saint de la Reine-Corbeau, pour son ascension divine : ses fidèles honorent les morts dans la joie plutôt que dans le deuil."
    },
    ...holiday(13, 9),
    category: "holyDays"
  },
  {
    title: "Barren Eve",
    description: {
      en: "Winter begins on the longest night of the year. In Wildemount, candles burn for those lost to war.",
      fr: "L'hiver commence par la nuit la plus longue de l'année. En Wildemount, on allume des bougies pour les victimes des guerres."
    },
    ...holiday(2, 10),
    category: "seasons"
  },
  {
    title: "Embertide",
    description: {
      en: "Bahamut's holy day: a solemn day for those who fell defending others.",
      fr: "Jour saint de Bahamut : un jour solennel en mémoire de ceux qui sont tombés en défendant les autres."
    },
    ...holiday(5, 10),
    category: "holyDays"
  },
  {
    title: "Day of Heart and Hearth",
    description: {
      en: "Kept in parts of Wildemount: out in the snow first, then indoors with family.",
      fr: "Fêté dans certaines régions de Wildemount : dehors dans la neige d'abord, puis au chaud en famille."
    },
    ...holiday(16, 10),
    category: "festivals"
  },
  {
    title: "Winter's Crest",
    description: {
      en: "Tal'Dorei celebrates its freedom from Errevon the Rimelord with music everywhere, gifts and decorated trees. The barrier between planes is at its thinnest.",
      fr: "Le Tal'Dorei fête sa libération du joug d'Errevon avec de la musique partout, des cadeaux et des arbres décorés. La frontière entre les plans est alors au plus mince."
    },
    ...holiday(20, 10),
    category: "festivals"
  }
]

/**
 * The calendar of Exandria (Critical Role): 11 months, 328 days, a 7-day week, years counted
 * Post-Divergence from year 0. Seasons as seen from the north (Tal'Dorei, Wildemount). Catha's
 * cycle is not given by the sources: a month or so. Ruidus, the red moon, moves unpredictably:
 * it is the GM's own (hidden), on a cycle drawn at random.
 */
export const exandria: CalendarTemplate = {
  id: "exandria",
  name: { en: "Calendar of Exandria", fr: "Calendrier d'Exandrie" },
  setting: { en: "Critical Role", fr: "Critical Role" },
  keywords: ["exandria", "exandrie", "tal'dorei", "wildemount", "dungeons & dragons", "d&d"],
  build({ locale, random }) {
    const today = { day: 1, month: 0, year: 836 }
    const ruidusCycle =
      RUIDUS_CYCLE_MIN + Math.floor(random() * (RUIDUS_CYCLE_MAX - RUIDUS_CYCLE_MIN + 1))

    return {
      name: exandria.name[locale],
      color: "violet",
      state: "draft",
      // Campaign Two starts in 836 P.D.
      today,
      months: monthList([
        { name: "Horisal", days: 29 },
        { name: "Misuthar", days: 30 },
        { name: "Dualahei", days: 30 },
        { name: "Thunsheer", days: 31 },
        { name: "Unndilar", days: 28 },
        { name: "Brussendar", days: 31 },
        { name: "Sydenstar", days: 32 },
        { name: "Fessuran", days: 29 },
        { name: "Quen'pillar", days: 27 },
        { name: "Cuersaar", days: 29 },
        { name: "Duscar", days: 32 }
      ]),
      weekdays: ["Miresen", "Grissen", "Whelsen", "Conthsen", "Folsen", "Yulisen", "Da'leysen"],
      weekStart: 0,
      leapRules: [],
      // Renewal Festival, Zenith, Harvest's Close and Barren Eve
      seasons: fourSeasons(locale, [
        { month: 2, day: 13 },
        { month: 4, day: 26 },
        { month: 7, day: 3 },
        { month: 10, day: 2 }
      ]),
      eras: [
        {
          name: "Post-Divergence",
          acronym: "P.D.",
          start: { day: 1, month: 0, year: 0 },
          resetYears: false,
          endsYear: false
        }
      ],
      ...sampleContent(locale, today, CATEGORIES, EVENTS),
      moons: [
        templateMoon({ name: "Catha", cycle: 33, color: "#f1f5f9", shadowColor: "#334155" }),
        templateMoon({
          name: "Ruidus",
          cycle: ruidusCycle,
          shift: Math.floor(random() * ruidusCycle),
          color: "#dc2626",
          shadowColor: "#450a0a",
          hidden: true
        })
      ]
    }
  }
}
