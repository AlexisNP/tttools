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

/**
 * Eberron's moons, in the order of the months named after them, with the colours the sources
 * give them (lit part, shadow)
 */
const MOONS: Array<[name: string, color: string, shadowColor: string]> = [
  ["Zarantyr", "#f8fafc", "#334155"], // Pearly white
  ["Olarune", "#fed7aa", "#7c2d12"], // Pale orange
  ["Therendor", "#d4d4d8", "#3f3f46"], // Pale grey
  ["Eyre", "#cbd5e1", "#1e293b"], // Silver grey
  ["Dravago", "#ddd6fe", "#3b2f7a"], // Pale lavender
  ["Nymm", "#fef08a", "#713f12"], // Pale yellow
  ["Lharvion", "#e7e5e4", "#0c0a09"], // Dull white, with a black chasm
  ["Barrakas", "#e5e7eb", "#374151"], // Pale grey
  ["Rhaan", "#bae6fd", "#0c4a6e"], // Pale blue
  ["Sypheros", "#a1a1aa", "#27272a"], // Smoky grey
  ["Aryth", "#fb923c", "#7c2d12"], // Orange red
  ["Vult", "#9ca3af", "#1f2937"] // Grey and pockmarked
]

const CATEGORIES = {
  holidays: { name: { en: "Holidays", fr: "Fêtes" }, color: "amber" },
  silverFlame: { name: "Silver Flame", color: "sky" },
  history: { name: { en: "History", fr: "Histoire" }, color: "red" }
} satisfies Record<string, SampleCategory>

/** A holiday every year from `year`, on `day` of month `month` (from 0) */
const holiday = (day: number, month: number, year = 1) => ({
  startDate: { day, month, year },
  repeat: YEARLY
})

/**
 * Holidays of the Sovereign Host and the Dark Six, kept since the kingdom's founding; holidays
 * of the Silver Flame, whose church dates from Tira Miron's sacrifice in 299 YK; and the
 * kingdom's founding and end. Names stay in English, as the setting's other names.
 */
const EVENTS: SampleEvent<keyof typeof CATEGORIES>[] = [
  {
    title: "Sun's Blessing",
    description: {
      en: "Dol Arrah's festival of peace. Enemies set their quarrels aside for a day.",
      fr: "La fête de la paix de Dol Arrah. Les ennemis mettent leurs querelles de côté le temps d'une journée."
    },
    ...holiday(15, 2),
    category: "holidays"
  },
  {
    title: "Aureon's Crown",
    description: {
      en: "Aureon's day of knowledge. Schools hold their graduations, and priests give sermons on lore.",
      fr: "Le jour du savoir d'Aureon. Les écoles remettent leurs diplômes, et les prêtres prêchent sur la connaissance."
    },
    ...holiday(26, 4),
    category: "holidays"
  },
  {
    title: "Brightblade",
    description: {
      en: "Dol Dorn's day, with contests of arms and of strength across Khorvaire.",
      fr: "Le jour de Dol Dorn, avec des concours d'armes et de force dans tout le Khorvaire."
    },
    ...holiday(12, 5),
    category: "holidays"
  },
  {
    title: "The Hunt",
    description: {
      en: "Balinor's day. Hunters track down a dangerous beast, and share its meat in a feast.",
      fr: "Le jour de Balinor. Les chasseurs traquent une bête dangereuse, et partagent sa viande lors d'un festin."
    },
    ...holiday(4, 7),
    category: "holidays"
  },
  {
    title: "Boldrei's Feast",
    description: {
      en: "Boldrei's day of hearth and community, with great feasts and many weddings.",
      fr: "Le jour du foyer et de la communauté de Boldrei, avec de grands festins et beaucoup de mariages."
    },
    ...holiday(9, 8),
    category: "holidays"
  },
  {
    title: "Wildnight",
    description: {
      en: "The Fury's nights, when passions run wild. The streets fill with revellers.",
      fr: "Les nuits de la Fury, quand les passions se déchaînent. Les rues se remplissent de fêtards."
    },
    ...holiday(18, 9),
    endDate: { day: 19, month: 9, year: 1 },
    category: "holidays"
  },
  {
    title: "Long Shadows",
    description: {
      en: "The three darkest nights of the year, the Shadow's own. Most people stay home, and dark magic grows stronger.",
      fr: "Les trois nuits les plus sombres de l'année, celles du Shadow. La plupart restent chez eux, et la magie noire gagne en force."
    },
    ...holiday(26, 11),
    endDate: { day: 28, month: 11, year: 1 },
    category: "holidays"
  },
  {
    title: "Rebirth Eve",
    description: {
      en: "A night of vigil and of spiritual renewal for the faithful of the Silver Flame.",
      fr: "Une nuit de veille et de renouveau spirituel pour les fidèles de la Silver Flame."
    },
    ...holiday(14, 0, 300),
    category: "silverFlame"
  },
  {
    title: "The Ascension",
    description: {
      en: "The faithful remember Tira Miron, who gave her life to bind a demon lord and became the Voice of the Flame.",
      fr: "Les fidèles se souviennent de Tira Miron, qui donna sa vie pour enchaîner un seigneur démon et devint la voix de la Silver Flame."
    },
    ...holiday(1, 9, 300),
    category: "silverFlame"
  },
  {
    title: "Fathen's Fall",
    description: {
      en: "The faithful honour Fathen, a hero of the Flame killed by wererats in the streets of Sharn.",
      fr: "Les fidèles honorent Fathen, un héros de la Silver Flame tué par des rats-garous dans les rues de Sharn."
    },
    ...holiday(25, 7, 300),
    location: "Sharn",
    category: "silverFlame"
  },
  {
    title: { en: "Founding of Galifar", fr: "Fondation de Galifar" },
    description: {
      en: "Galifar ir'Wynarn I unites the Five Nations into one kingdom. Years are counted from its founding.",
      fr: "Galifar ir'Wynarn Ier unit les Cinq Nations en un seul royaume. Les années se comptent depuis sa fondation."
    },
    startDate: { day: 1, month: 0, year: 1 },
    category: "history"
  },
  {
    title: "The Day of Mourning",
    description: {
      en: "Cyre is destroyed in a day, for reasons no one knows. A dead-grey mist covers what is now the Mournland.",
      fr: "Cyre est détruit en un jour, sans que personne ne sache pourquoi. Une brume grise et morte recouvre ce qui est désormais le Mournland."
    },
    startDate: { day: 20, month: 1, year: 994 },
    location: "Cyre",
    category: "history"
  },
  {
    title: "Treaty of Thronehold",
    description: {
      en: "The treaty that ends the Last War is signed in 996 YK, and its anniversary kept since.",
      fr: "Le traité qui met fin à la Dernière Guerre est signé en 996 YK, et son anniversaire fêté depuis."
    },
    ...holiday(11, 10, 996),
    location: "Thronehold",
    category: "history"
  }
]

/**
 * The Galifar calendar (Eberron): 12 months of 4 seven-day weeks, each named after one of the
 * 12 moons. Years are counted from the founding of Galifar (YK), from 998 YK, the setting's
 * present. The sources give the moons no cycles: here they take 28 to 105 days, a week more
 * each, so they rarely line up.
 */
export const galifar: CalendarTemplate = {
  id: "galifar",
  name: { en: "Galifar calendar", fr: "Calendrier de Galifar" },
  setting: { en: "Eberron", fr: "Eberron" },
  keywords: ["khorvaire", "dungeons & dragons", "d&d", "dragonmarks"],
  build({ locale }) {
    const today = { day: 1, month: 0, year: 998 }
    return {
      name: galifar.name[locale],
      color: "emerald",
      state: "draft",
      today,
      months: monthList(MOONS.map(([name]) => ({ name, days: 28 }))),
      weekdays: ["Sul", "Mol", "Zol", "Wir", "Zor", "Far", "Sar"],
      weekStart: 0,
      leapRules: [],
      // Early spring (Therendor), early summer (Nymm), early autumn (Rhaan), early winter (Vult)
      seasons: fourSeasons(locale, [{ month: 2 }, { month: 5 }, { month: 8 }, { month: 11 }]),
      eras: [
        {
          name: "Years of the Kingdom",
          acronym: "YK",
          start: { day: 1, month: 0, year: 1 },
          resetYears: false,
          endsYear: false
        }
      ],
      ...sampleContent(locale, today, CATEGORIES, EVENTS),
      moons: MOONS.map(([name, color, shadowColor], index) =>
        templateMoon({ name, cycle: 28 + 7 * index, color, shadowColor })
      )
    }
  }
}
