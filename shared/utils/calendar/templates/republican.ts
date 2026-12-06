import type { RPGDate } from "@@/models/Date"
import { daysToRPGDate, rpgDateToDays } from "../days"
import { calendarFrame, type CalendarFrame } from "../frame"
import {
  fourSeasons,
  gregorianDays,
  localGregorianDays,
  monthList,
  sampleContent,
  YEARLY,
  type SampleCategory,
  type SampleEvent
} from "./helpers"
import type { CalendarTemplate } from "./types"

/** 1 Vendémiaire of year I, the calendar's first day */
const EPOCH = gregorianDays(1792, 8, 22)
/** Index of the complementary days in the months below */
const SANSCULOTTIDES = 12

const CATEGORIES = {
  festivals: { name: { en: "Festivals", fr: "Fêtes" }, color: "rose" },
  history: { name: { en: "History", fr: "Histoire" }, color: "blue" }
} satisfies Record<string, SampleCategory>

/** The festivals of the complementary days, in their order, French in every language */
const COMPLEMENTARY_FESTIVALS = [
  {
    title: "Fête de la Vertu",
    description: {
      en: "The first complementary day celebrates virtue.",
      fr: "Le premier jour complémentaire célèbre la vertu."
    }
  },
  {
    title: "Fête du Génie",
    description: {
      en: "The second celebrates genius: the arts, sciences and inventions.",
      fr: "Le deuxième célèbre le génie : les arts, les sciences et les inventions."
    }
  },
  {
    title: "Fête du Travail",
    description: {
      en: "The third celebrates labour.",
      fr: "Le troisième célèbre le travail."
    }
  },
  {
    title: "Fête de l'Opinion",
    description: {
      en: "The fourth celebrates opinion: a day to speak freely, even mockingly, of those in office.",
      fr: "Le quatrième célèbre l'opinion : un jour pour parler librement, même en se moquant, de ceux qui gouvernent."
    }
  },
  {
    title: "Fête des Récompenses",
    description: {
      en: "The fifth celebrates rewards: the nation honours those who served it.",
      fr: "Le cinquième célèbre les récompenses : la nation honore ceux qui l'ont servie."
    }
  },
  {
    title: "Fête de la Révolution",
    description: {
      en: "In leap years only, a sixth day celebrates the Revolution.",
      fr: "Les années sextiles seulement, un sixième jour célèbre la Révolution."
    }
  }
]

/** The calendar's date of the day `gregorianDays` numbers `days` */
function republicanDate(days: number, frame: CalendarFrame): RPGDate {
  const firstDay = rpgDateToDays({ day: 1, month: 0, year: 1 }, frame)
  return daysToRPGDate(firstDay + days - EPOCH, frame)
}

/**
 * The New Year, the complementary days' festivals, and days of the Revolution and the Empire
 * while the calendar was in use: those are given as we write them (month from 1), converted.
 */
function sampleEvents(frame: CalendarFrame): SampleEvent<keyof typeof CATEGORIES>[] {
  const fromGregorian = (year: number, month: number, day: number) =>
    republicanDate(gregorianDays(year, month - 1, day), frame)

  return [
    {
      title: { en: "New Year's Day", fr: "Jour de l'an" },
      description: {
        en: "The year begins on the autumn equinox, as the first one did on 22 September 1792: year I of the Republic.",
        fr: "L'année commence à l'équinoxe d'automne, comme la première le 22 septembre 1792 : l'an I de la République."
      },
      startDate: { day: 1, month: 0, year: 1 },
      repeat: YEARLY,
      category: "festivals"
    },
    // Kept from year II, the first after the calendar was adopted; the sixth day from year III,
    // the first leap year
    ...COMPLEMENTARY_FESTIVALS.map((festival, index) => ({
      ...festival,
      startDate: { day: index + 1, month: SANSCULOTTIDES, year: index < 5 ? 2 : 3 },
      repeat: YEARLY,
      category: "festivals" as const
    })),
    {
      title: { en: "Execution of Louis XVI", fr: "Exécution de Louis XVI" },
      description: {
        en: "The former king is guillotined, after his trial by the Convention.",
        fr: "L'ancien roi est guillotiné, après son procès devant la Convention."
      },
      location: "Paris",
      startDate: fromGregorian(1793, 1, 21),
      category: "history"
    },
    {
      title: { en: "Calendar adopted", fr: "Adoption du calendrier" },
      description: {
        en: "The Convention adopts this calendar, whose years count from the Republic's first day.",
        fr: "La Convention adopte ce calendrier, dont les années comptent depuis le premier jour de la République."
      },
      startDate: fromGregorian(1793, 10, 5),
      category: "history"
    },
    {
      title: "Fête de l'Être suprême",
      description: {
        en: "Robespierre leads a grand festival of the new civic religion in Paris.",
        fr: "Robespierre conduit à Paris une grande fête de la nouvelle religion civique."
      },
      location: "Paris",
      startDate: fromGregorian(1794, 6, 8),
      category: "history"
    },
    {
      title: { en: "Fall of Robespierre", fr: "Chute de Robespierre" },
      description: {
        en: "The Convention turns on Robespierre, arrested on 9 Thermidor and guillotined the next day.",
        fr: "La Convention se retourne contre Robespierre, arrêté le 9 Thermidor et guillotiné le lendemain."
      },
      location: "Paris",
      startDate: fromGregorian(1794, 7, 27),
      endDate: fromGregorian(1794, 7, 28),
      category: "history"
    },
    {
      title: { en: "Royalist insurrection", fr: "Insurrection royaliste" },
      description: {
        en: "General Bonaparte puts down a royalist uprising in Paris with cannon fire.",
        fr: "Le général Bonaparte écrase à coups de canon un soulèvement royaliste à Paris."
      },
      location: "Paris",
      startDate: fromGregorian(1795, 10, 5),
      category: "history"
    },
    {
      title: { en: "Coup of 18 Brumaire", fr: "Coup d'État du 18 Brumaire" },
      description: {
        en: "Napoleon Bonaparte overthrows the Directory, and soon rules as First Consul.",
        fr: "Napoléon Bonaparte renverse le Directoire, et gouverne bientôt en Premier consul."
      },
      startDate: fromGregorian(1799, 11, 9),
      category: "history"
    },
    {
      title: { en: "Coronation of Napoleon", fr: "Sacre de Napoléon" },
      description: {
        en: "Napoleon crowns himself Emperor of the French.",
        fr: "Napoléon se couronne empereur des Français."
      },
      location: "Notre-Dame de Paris",
      startDate: fromGregorian(1804, 12, 2),
      category: "history"
    },
    {
      title: { en: "Back to the Gregorian calendar", fr: "Retour au calendrier grégorien" },
      description: {
        en: "The Empire drops this calendar: after 10 Nivôse XIV comes 1 January 1806.",
        fr: "L'Empire abandonne ce calendrier : après le 10 Nivôse an XIV vient le 1er janvier 1806."
      },
      startDate: fromGregorian(1806, 1, 1),
      category: "history"
    }
  ]
}

/**
 * The French Republican calendar: 12 months of three décades, then 5 complementary days (6 in
 * leap years) outside the décades. Its names are French in every language.
 *
 * The leap years are the ones the calendar had while in use, III, VII and XI, and every 4 years
 * after that, so that dates of the time (18 Brumaire VIII, 9 November 1799) convert right. Then
 * as in Gregorian centuries, CIII, CCIII and CCCIII are not, CDIII is: years keep starting on
 * the autumn equinox, give or take a day. It starts today, converted. Its sample events are
 * festivals and days of the Revolution, converted too.
 */
export const republican: CalendarTemplate = {
  id: "republican",
  name: { en: "French Republican calendar", fr: "Calendrier républicain" },
  setting: { en: "French Revolution", fr: "Révolution française" },
  keywords: ["revolution", "révolution", "france", "décade", "sansculottides"],
  build({ locale, now }) {
    const months = monthList([
      { name: "Vendémiaire", days: 30 },
      { name: "Brumaire", days: 30 },
      { name: "Frimaire", days: 30 },
      { name: "Nivôse", days: 30 },
      { name: "Pluviôse", days: 30 },
      { name: "Ventôse", days: 30 },
      { name: "Germinal", days: 30 },
      { name: "Floréal", days: 30 },
      { name: "Prairial", days: 30 },
      { name: "Messidor", days: 30 },
      { name: "Thermidor", days: 30 },
      { name: "Fructidor", days: 30 },
      { name: "Sansculottides", days: 5, extra: true }
    ])
    const leapRules = [
      { month: SANSCULOTTIDES, days: 1, every: 4, offset: 3 },
      // Rules apply from their offset both ways: year III is leap by all three
      { month: SANSCULOTTIDES, days: -1, every: 100, offset: 3 },
      { month: SANSCULOTTIDES, days: 1, every: 400, offset: 3 }
    ]
    const frame = calendarFrame(months, leapRules)
    const today = republicanDate(localGregorianDays(now), frame)

    return {
      name: republican.name[locale],
      color: "red",
      state: "draft",
      today,
      months,
      weekdays: [
        "Primidi",
        "Duodi",
        "Tridi",
        "Quartidi",
        "Quintidi",
        "Sextidi",
        "Septidi",
        "Octidi",
        "Nonidi",
        "Décadi"
      ],
      // 360 days with a weekday a year: every month starts on a primidi
      weekStart: 0,
      leapRules,
      // Each season is three months, from autumn
      seasons: fourSeasons(locale, [{ month: 6 }, { month: 9 }, { month: 0 }, { month: 3 }]),
      eras: [],
      ...sampleContent(locale, today, CATEGORIES, sampleEvents(frame)),
      moons: []
    }
  }
}
