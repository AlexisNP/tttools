import { fourSeasons, monthList, sampleContent, templateMoon } from "./helpers"
import type { CalendarTemplate } from "./types"

/** Ruidus has no known cycle: each calendar draws one, in days */
export const RUIDUS_CYCLE_MIN = 120
export const RUIDUS_CYCLE_MAX = 240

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
      ...sampleContent(locale, today, {}, []),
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
