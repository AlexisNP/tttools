import { daysToRPGDate, rpgDateToDays } from "../days"
import { calendarFrame } from "../frame"
import { fourSeasons, gregorianDays, localGregorianDays, monthList } from "./helpers"
import type { CalendarTemplate } from "./types"

/** 1 Vendémiaire of year I, the calendar's first day */
const EPOCH = gregorianDays(1792, 8, 22)
/** Index of the complementary days in the months below */
const SANSCULOTTIDES = 12

/**
 * The French Republican calendar: 12 months of three décades, then 5 complementary days (6 in
 * leap years) outside the décades. Its names are French in every language.
 *
 * The leap years are the ones the calendar had while in use, III, VII and XI, and every 4 years
 * after that, so that dates of the time (18 Brumaire VIII, 9 November 1799) convert right. Then
 * as in Gregorian centuries, CIII, CCIII and CCCIII are not, CDIII is: years keep starting on
 * the autumn equinox, give or take a day. It starts today, converted.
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
    const firstDay = rpgDateToDays({ day: 1, month: 0, year: 1 }, frame)

    return {
      name: republican.name[locale],
      color: "red",
      state: "draft",
      today: daysToRPGDate(firstDay + localGregorianDays(now) - EPOCH, frame),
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
      categories: [],
      moons: []
    }
  }
}
