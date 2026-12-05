import { describe, expect, it } from "vitest"
import { areValidWeekdays, postCalendarSchema } from "@@/models/CalendarConfig"
import { seasonOf } from "@@/models/Season"
import {
  calendarFrame,
  daysInYear,
  daysToRPGDate,
  isCalendarDate,
  monthDays,
  moonPhaseOn,
  rpgDateToDays,
  weekdayOf
} from "#shared/utils/calendar"
import {
  calendarTemplates,
  type TemplateCalendar,
  type TemplateContext,
  type TemplateLocale
} from "#shared/utils/calendar/templates"
import { gregorian } from "#shared/utils/calendar/templates/gregorian"
import {
  exandria,
  RUIDUS_CYCLE_MAX,
  RUIDUS_CYCLE_MIN
} from "#shared/utils/calendar/templates/exandria"
import { harptos } from "#shared/utils/calendar/templates/harptos"
import { republican } from "#shared/utils/calendar/templates/republican"
import { galifar } from "#shared/utils/calendar/templates/galifar"
import { calendarMonthsIssues } from "@@/server/utils/calendarMonths"

/** Noon where the tests run: local days are the ones templates read */
const at = (year: number, month: number, day: number) => {
  const now = new Date(2000, month, day, 12)
  now.setFullYear(year)
  return now
}

const context = (overrides: Partial<TemplateContext> = {}): TemplateContext => ({
  locale: "en",
  now: at(2026, 11, 5),
  random: () => 0.5,
  ...overrides
})

const frameOf = (calendar: TemplateCalendar) =>
  calendarFrame(calendar.months, calendar.leapRules, calendar.eras)

/** The calendar's date of a day of our world */
const gregorianToday = (year: number, month: number, day: number) =>
  gregorian.build(context({ now: at(year, month, day) })).today

describe("calendar templates", () => {
  const locales: TemplateLocale[] = ["en", "fr"]

  const cases = calendarTemplates.flatMap((template) =>
    locales.map((locale) => ({ id: template.id, template, locale }))
  )

  it.each(cases)("build a calendar the API takes ($id, $locale)", ({ template, locale }) => {
    const calendar = template.build(context({ locale }))
    const parsed = postCalendarSchema.safeParse({ ...calendar, worldId: 1 })
    expect(parsed.error?.issues ?? []).toEqual([])

    expect(
      calendarMonthsIssues(
        calendar.months,
        calendar.leapRules,
        calendar.seasons,
        calendar.eras,
        calendar.today
      )
    ).toEqual([])
    expect(isCalendarDate(calendar.today, frameOf(calendar))).toBe(true)
    expect(areValidWeekdays(calendar.weekdays)).toBe(true)
    expect(calendar.months.map((month) => month.position)).toEqual(
      calendar.months.map((_, index) => index)
    )
    expect(calendar.name).toBe(template.name[locale])
  })

  it("have distinct ids", () => {
    const ids = calendarTemplates.map((template) => template.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("write generic words in the user's language, and setting names as they are", () => {
    const en = harptos.build(context())
    const fr = harptos.build(context({ locale: "fr" }))
    expect(en.seasons.map((season) => season.name)).toEqual([
      "Spring",
      "Summer",
      "Autumn",
      "Winter"
    ])
    expect(fr.seasons.map((season) => season.name)).toEqual([
      "Printemps",
      "Été",
      "Automne",
      "Hiver"
    ])
    expect(fr.weekdays[0]).toBe("Premier jour")
    expect(fr.months).toEqual(en.months)

    expect(republican.build(context()).months[0]!.name).toBe("Vendémiaire")
  })
})

describe("Gregorian template", () => {
  it("starts today, with real leap years", () => {
    expect(gregorianToday(2026, 11, 5)).toEqual({ day: 5, month: 11, year: 2026 })
    expect(gregorianToday(2024, 1, 29)).toEqual({ day: 29, month: 1, year: 2024 })
    expect(gregorianToday(2000, 2, 1)).toEqual({ day: 1, month: 2, year: 2000 })

    const calendar = gregorian.build(context())
    const frame = frameOf(calendar)
    expect([1900, 2000, 2023, 2024].map((year) => daysInYear(year, frame))).toEqual([
      365, 366, 365, 366
    ])
  })

  it("names months and weekdays in the user's language, Monday first", () => {
    const fr = gregorian.build(context({ locale: "fr" }))
    expect(fr.name).toBe("Calendrier grégorien")
    expect(fr.months[7]!.name).toBe("Août")
    expect(fr.weekdays).toEqual([
      "Lundi",
      "Mardi",
      "Mercredi",
      "Jeudi",
      "Vendredi",
      "Samedi",
      "Dimanche"
    ])
    expect(fr.moons[0]!.name).toBe("Lune")
  })

  it("puts days on their real weekday", () => {
    const calendar = gregorian.build(context())
    const frame = frameOf(calendar)
    const weekday = (day: number, month: number, year: number) =>
      calendar.weekdays[weekdayOf({ day, month, year }, frame, 7, calendar.weekStart)!]

    expect(weekday(5, 11, 2026)).toBe("Saturday")
    expect(weekday(1, 0, 2000)).toBe("Saturday")
    expect(weekday(20, 6, 1969)).toBe("Sunday")
    expect(weekday(14, 6, 1789)).toBe("Tuesday")
  })

  it("follows the real Moon around today", () => {
    const calendar = gregorian.build(context())
    const frame = frameOf(calendar)
    const phase = (day: number, month: number, year: number) =>
      moonPhaseOn(calendar.moons[0]!, { day, month, year }, frame).name

    expect(calendar.moons[0]!.cycle).toBe(29.53)
    // Full on 13 January 2025 and 8 November 2022 (an eclipse of the Moon), new on 29 January
    // 2025, and 8 April 2024 and 11 August 1999 (eclipses of the Sun)
    expect(phase(13, 0, 2025)).toBe("full")
    expect(phase(8, 10, 2022)).toBe("full")
    expect(phase(29, 0, 2025)).toBe("new")
    expect(phase(8, 3, 2024)).toBe("new")
    expect(phase(11, 7, 1999)).toBe("new")
  })
})

describe("Exandria template", () => {
  it("has 328 days and its seasons last as the sources say", () => {
    const calendar = exandria.build(context())
    const frame = frameOf(calendar)
    expect(daysInYear(836, frame)).toBe(328)

    const first = rpgDateToDays({ day: 1, month: 0, year: 836 }, frame)
    const lengths = new Map<string, number>()
    for (let day = first; day < first + 328; day++) {
      const season = seasonOf(daysToRPGDate(day, frame), calendar.seasons)!.name
      lengths.set(season, (lengths.get(season) ?? 0) + 1)
    }
    expect(Object.fromEntries(lengths)).toEqual({
      Winter: 102,
      Spring: 74,
      Summer: 68,
      Autumn: 84
    })
  })

  it("draws a cycle for Ruidus, a moon only the GM sees", () => {
    const low = exandria.build(context({ random: () => 0 })).moons[1]!
    const high = exandria.build(context({ random: () => 0.9999 })).moons[1]!
    expect(low).toMatchObject({ name: "Ruidus", cycle: RUIDUS_CYCLE_MIN, shift: 0, hidden: true })
    expect(high).toMatchObject({ cycle: RUIDUS_CYCLE_MAX, shift: RUIDUS_CYCLE_MAX - 1 })
    expect(exandria.build(context()).moons[0]).toMatchObject({ name: "Catha", hidden: false })
  })

  it("counts years Post-Divergence", () => {
    const calendar = exandria.build(context())
    expect(calendar.today).toEqual({ day: 1, month: 0, year: 836 })
    expect(calendar.eras).toMatchObject([{ acronym: "P.D.", start: { year: 0 } }])
  })
})

describe("Harptos template", () => {
  const calendar = harptos.build(context())
  const frame = frameOf(calendar)
  const shieldmeet = calendar.months.findIndex((month) => month.name === "Shieldmeet")

  it("has Shieldmeet every 4 years", () => {
    expect([1488, 1491, 1492, 1493].map((year) => monthDays(shieldmeet, year, frame))).toEqual([
      1, 0, 1, 0
    ])
    expect([1492, 1493].map((year) => daysInYear(year, frame))).toEqual([366, 365])
  })

  it("keeps the festivals out of the tendays", () => {
    const weekday = (day: number, month: number) =>
      weekdayOf({ day, month, year: 1492 }, frame, 10, calendar.weekStart)
    expect(weekday(1, 0)).toBe(0)
    expect(weekday(1, 1)).toBeNull()
    expect(weekday(1, 2)).toBe(0)
    expect(weekday(1, shieldmeet)).toBeNull()
    expect(weekday(30, 17)).toBe(9)
  })

  it("has Selûne full on 1 Hammer 1492 DR, new a half-cycle later", () => {
    const phase = (day: number, month: number) =>
      moonPhaseOn(calendar.moons[0]!, { day, month, year: 1492 }, frame).name
    expect(phase(1, 0)).toBe("full")
    expect(phase(16, 0)).toBe("new")
  })
})

describe("French Republican template", () => {
  const today = (year: number, month: number, day: number) =>
    republican.build(context({ now: at(year, month, day) })).today

  it("converts dates of the time as they were", () => {
    expect(today(1792, 8, 22)).toEqual({ day: 1, month: 0, year: 1 })
    // 9 Thermidor II and 18 Brumaire VIII
    expect(today(1794, 6, 27)).toEqual({ day: 9, month: 10, year: 2 })
    expect(today(1799, 10, 9)).toEqual({ day: 18, month: 1, year: 8 })
    // The 6th complementary day of year III, a leap year
    expect(today(1795, 8, 22)).toEqual({ day: 6, month: 12, year: 3 })
    // Abolished from 1 January 1806, 11 Nivôse XIV
    expect(today(1806, 0, 1)).toEqual({ day: 11, month: 3, year: 14 })
  })

  it("starts today, near the autumn equinox each year", () => {
    expect(today(2026, 11, 5)).toEqual({ day: 15, month: 2, year: 235 })
    expect(today(2026, 8, 22)).toEqual({ day: 1, month: 0, year: 235 })
    expect(today(2027, 8, 22)).toEqual({ day: 6, month: 12, year: 235 })
    expect(today(1892, 8, 23)).toEqual({ day: 1, month: 0, year: 101 })
  })

  it("starts every month on a primidi, the complementary days outside the décades", () => {
    const calendar = republican.build(context())
    const frame = frameOf(calendar)
    const weekday = (day: number, month: number) =>
      weekdayOf({ day, month, year: 235 }, frame, 10, calendar.weekStart)
    expect(calendar.months.slice(0, 12).map((_, month) => weekday(1, month))).toEqual(
      Array(12).fill(0)
    )
    expect(weekday(1, 12)).toBeNull()
  })
})

describe("Galifar template", () => {
  it("has 12 months of 4 weeks, each starting on Sul", () => {
    const calendar = galifar.build(context())
    const frame = frameOf(calendar)
    expect(daysInYear(998, frame)).toBe(336)
    expect(
      calendar.months.map((_, month) =>
        weekdayOf({ day: 1, month, year: 998 }, frame, 7, calendar.weekStart)
      )
    ).toEqual(Array(12).fill(0))
  })

  it("has a moon for each month", () => {
    const { months, moons } = galifar.build(context())
    expect(moons.map((moon) => moon.name)).toEqual(months.map((month) => month.name))
    expect(new Set(moons.map((moon) => moon.cycle)).size).toBe(12)
  })
})
