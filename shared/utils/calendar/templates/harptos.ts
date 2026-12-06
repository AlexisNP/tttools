import { rpgDateToDays } from "../days"
import { calendarFrame } from "../frame"
import { alignedMoonShift, fourSeasons, monthList, sampleContent, templateMoon } from "./helpers"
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

/** Selûne's cycle: 30 days and 10.5 hours, 48 cycles every 4 years */
const SELUNE_CYCLE = 30.44
/** Index of Shieldmeet, the leap festival, in the months below */
const SHIELDMEET = 10

/**
 * The calendar of Harptos (Forgotten Realms): 12 months of three tendays, and festival days
 * between some of them, outside the tendays. Shieldmeet, after Midsummer, only comes every 4
 * years. Years are counted Dale Reckoning, from 1492 DR (the 5th edition's present). Selûne is
 * full at midnight on 1 Hammer 1372 DR, and so on 1 Hammer 1492 DR, 120 years (1,440 cycles)
 * later.
 */
export const harptos: CalendarTemplate = {
  id: "harptos",
  name: { en: "Calendar of Harptos", fr: "Calendrier de Harptos" },
  setting: { en: "Forgotten Realms", fr: "Royaumes Oubliés" },
  keywords: ["faerûn", "faerun", "toril", "dungeons & dragons", "d&d", "tenday", "décade"],
  build({ locale }) {
    const months = monthList([
      { name: "Hammer", days: 30 },
      { name: "Midwinter", days: 1, extra: true },
      { name: "Alturiak", days: 30 },
      { name: "Ches", days: 30 },
      { name: "Tarsakh", days: 30 },
      { name: "Greengrass", days: 1, extra: true },
      { name: "Mirtul", days: 30 },
      { name: "Kythorn", days: 30 },
      { name: "Flamerule", days: 30 },
      { name: "Midsummer", days: 1, extra: true },
      { name: "Shieldmeet", days: 0, extra: true },
      { name: "Eleasis", days: 30 },
      { name: "Eleint", days: 30 },
      { name: "Highharvestide", days: 1, extra: true },
      { name: "Marpenoth", days: 30 },
      { name: "Uktar", days: 30 },
      { name: "Feast of the Moon", days: 1, extra: true },
      { name: "Nightal", days: 30 }
    ])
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
          name: "Dalereckoning",
          acronym: "DR",
          start: { day: 1, month: 0, year: 1 },
          resetYears: false,
          endsYear: false
        }
      ],
      ...sampleContent(locale, today, {}, []),
      moons: [
        templateMoon({
          name: "Selûne",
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
