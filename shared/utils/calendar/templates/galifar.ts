import { fourSeasons, monthList, sampleContent, templateMoon } from "./helpers"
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
      ...sampleContent(locale, today, {}, []),
      moons: MOONS.map(([name, color, shadowColor], index) =>
        templateMoon({ name, cycle: 28 + 7 * index, color, shadowColor })
      )
    }
  }
}
