import { describe, expect, it } from "vitest"
import { areValidWeekdays, postCalendarSchema } from "@@/models/CalendarConfig"
import { seasonOf } from "@@/models/Season"
import {
  calendarFrame,
  daysInYear,
  compareRPGDates,
  daysToRPGDate,
  eventDateIssues,
  eventOccurrences,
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
  type TemplateEvent,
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
import {
  RANDOM_LIMITS,
  randomTemplate,
  seededRandom
} from "#shared/utils/calendar/templates/random"
import { calendarMonthsIssues } from "@@/server/utils/calendar/calendarMonths"

/** Noon where the tests run: local days are the ones templates read */
const at = (year: number, month: number, day: number) => {
  const now = new Date(2000, month, day, 12)
  now.setFullYear(year)
  return now
}

const context = (overrides: Partial<TemplateContext> = {}): TemplateContext => ({
  locale: "en",
  now: at(2026, 11, 5),
  random: seededRandom(1),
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
    // The random calendar gets an invented name of its own
    if (template !== randomTemplate) expect(calendar.name).toBe(template.name[locale])
  })

  it("have distinct ids", () => {
    const ids = calendarTemplates.map((template) => template.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("write generic words in the user's language, and setting names as they are", () => {
    const en = exandria.build(context())
    const fr = exandria.build(context({ locale: "fr" }))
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
    expect(fr.weekdays).toEqual(en.weekdays)
    expect(fr.months).toEqual(en.months)
    expect(harptos.build(context({ locale: "fr" })).weekdays[0]).toBe("Premier jour")

    expect(republican.build(context()).months[0]!.name).toBe("Vendémiaire")
  })
})

describe("template sample content", () => {
  const cases = calendarTemplates.flatMap((template) =>
    (["en", "fr"] as const).map((locale) => ({ id: template.id, template, locale }))
  )
  /** Templates with sample events of their own, besides the GM's first session */
  const withSamples = calendarTemplates

  it.each(cases)("fits its calendar ($id, $locale)", ({ template, locale }) => {
    const calendar = template.build(context({ locale }))
    const frame = frameOf(calendar)

    for (const event of calendar.events) {
      expect(
        eventDateIssues(event.startDate, event.endDate, frame, event.repeat),
        event.title
      ).toEqual([])
      expect(event.description ?? "<p></p>").toMatch(/^<p>[^<>]+<\/p>$/)
    }
    const categories = calendar.categories.map((category) => category.name.toLowerCase())
    expect(new Set(categories).size).toBe(categories.length)
    // Each category has an event
    expect(new Set(calendar.events.map((event) => event.category)).size).toBe(
      calendar.categories.length
    )
  })

  it.each(cases)("has the GM's private notes ($id, $locale)", ({ template, locale }) => {
    const calendar = template.build(context({ locale }))
    const gmNotes = calendar.categories.length - 1

    expect(calendar.categories[gmNotes]).toEqual({
      name: locale === "en" ? "GM notes" : "Notes du MJ",
      color: "black",
      hidden: true
    })
    const notes = calendar.events.filter((event) => event.category === gmNotes)
    expect(notes).toMatchObject([
      {
        title: locale === "en" ? "Session 1" : "Séance 1",
        startDate: calendar.today,
        endDate: null,
        repeat: null,
        hidden: true
      }
    ])
    // Nothing else is private
    expect(calendar.events.filter((event) => event.hidden)).toEqual(notes)
  })

  it.each(withSamples.map((template) => ({ id: template.id, template })))(
    "has 10 to 20 events, the same in both languages but for their words ($id)",
    ({ template }) => {
      const en = template.build(context())
      const fr = template.build(context({ locale: "fr" }))

      expect(en.events.length).toBeGreaterThanOrEqual(10)
      expect(en.events.length).toBeLessThanOrEqual(20)
      const shape = (calendar: TemplateCalendar) =>
        calendar.events.map(({ startDate, endDate, repeat, category, hidden }) => ({
          startDate,
          endDate,
          repeat,
          category,
          hidden
        }))
      expect(shape(fr)).toEqual(shape(en))
      expect(fr.categories.map((category) => category.color)).toEqual(
        en.categories.map((category) => category.color)
      )
    }
  )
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

describe("Gregorian template sample events", () => {
  const eventsOf = (locale: TemplateLocale) =>
    new Map(gregorian.build(context({ locale })).events.map((event) => [event.title, event]))

  it("keeps holidays every year, and days of history once", () => {
    const en = eventsOf("en")
    expect(en.get("Christmas")).toMatchObject({
      startDate: { day: 25, month: 11, year: 1583 },
      repeat: { unit: "year", every: 1 }
    })
    expect(en.get("Storming of the Bastille")).toMatchObject({
      startDate: { day: 14, month: 6, year: 1789 },
      location: "Paris",
      repeat: null
    })
    // Over several days
    expect(en.get("Apollo 11")).toMatchObject({
      startDate: { day: 16, month: 6, year: 1969 },
      endDate: { day: 24, month: 6, year: 1969 }
    })
  })

  it("writes its events in the user's language", () => {
    const fr = eventsOf("fr")
    expect(fr.get("Noël")!.description).toContain("naissance de Jésus")
    expect(fr.get("Apollo 11")!.location).toBe("Mer de la Tranquillité")
    expect(gregorian.build(context({ locale: "fr" })).categories.map(({ name }) => name)).toEqual([
      "Fêtes",
      "Histoire",
      "Ciel",
      "Notes du MJ"
    ])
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

describe("Exandria template sample events", () => {
  const calendar = exandria.build(context())
  const eventsByTitle = new Map(calendar.events.map((event) => [event.title, event]))

  it("starts the seasons with their festivals", () => {
    const starts = ["Renewal Festival", "Zenith", "Harvest's Close", "Barren Eve"].map((title) => {
      const { day, month } = eventsByTitle.get(title)!.startDate
      return { day, month }
    })
    expect(starts).toEqual(
      calendar.seasons.map((season) => ({ day: season.day ?? 1, month: season.month }))
    )
  })

  it("keeps the holidays every year, Highsummer for a week", () => {
    expect(calendar.events.filter((event) => !event.hidden).map((event) => event.repeat)).toEqual(
      Array(15).fill({ unit: "year", every: 1 })
    )
    expect(eventsByTitle.get("Highsummer")).toMatchObject({
      startDate: { day: 15, month: 6, year: 0 },
      endDate: { day: 21, month: 6, year: 0 }
    })
  })

  it("keeps the holidays' names in French, and describes them in French", () => {
    const fr = exandria.build(context({ locale: "fr" }))
    expect(fr.events[0]).toMatchObject({ title: "New Dawn" })
    expect(fr.events[0]!.description).toContain("jour saint d'Avandra")
  })
})

describe("Harptos template", () => {
  /** A sample event, as occurrences take it */
  const repeatable = ({ startDate, endDate, repeat }: TemplateEvent) => ({
    startDate,
    endDate: endDate ?? undefined,
    repeat: repeat ? { unit: repeat.unit, every: repeat.every } : undefined
  })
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

  it("names its months, festivals, years and moon as the French books do", () => {
    const fr = harptos.build(context({ locale: "fr" }))
    expect(fr.months.map((month) => month.name)).toEqual([
      "Martel",
      "Hiver fatal",
      "Alturiak",
      "Ches",
      "Tarsakh",
      "Herbeverte",
      "Mirtul",
      "Kythorn",
      "Flammerige",
      "Longue nuit",
      "Rencontre des boucliers",
      "Eléasis",
      "Eleinte",
      "Grandes moissons",
      "Marpenoth",
      "Uktar",
      "Fête de la lune",
      "Nuiteuse"
    ])
    expect(fr.months.map(({ days, kind, inWeek }) => ({ days, kind, inWeek }))).toEqual(
      calendar.months.map(({ days, kind, inWeek }) => ({ days, kind, inWeek }))
    )
    expect(fr.eras[0]).toMatchObject({ name: "Calendrier des Vaux", acronym: "CV" })
    expect(fr.moons[0]!.name).toBe("Séluné")
    expect(calendar.eras[0]).toMatchObject({ name: "Dalereckoning", acronym: "DR" })
    expect(calendar.months[0]!.name).toBe("Hammer")
  })

  it("holds a festival on each festival day, Shieldmeet only when it comes", () => {
    const festivalDays = calendar.months.flatMap((month, index) => (month.kind ? [index] : []))
    const festivals = calendar.events.filter((event) => event.category === 0)
    expect(festivals.map((event) => event.startDate.month)).toEqual(festivalDays)

    const shieldmeetEvent = festivals.find((event) => event.title === "Shieldmeet")!
    const years = eventOccurrences(
      repeatable(shieldmeetEvent),
      { day: 1, month: 0, year: 1484 },
      { day: 30, month: 17, year: 1496 },
      frame
    ).map((occurrence) => occurrence.startDate.year)
    expect(years).toEqual([1484, 1488, 1492, 1496])
  })

  it("has elven holidays over several days, through Midwinter", () => {
    const memory = calendar.events.find((event) => event.title === "Memory of the Slaughter")!
    const [first] = eventOccurrences(
      repeatable(memory),
      { day: 1, month: 0, year: 1492 },
      { day: 30, month: 17, year: 1492 },
      frame
    )
    expect(first).toEqual({
      index: 1491,
      startDate: { day: 30, month: 0, year: 1492 },
      endDate: { day: 1, month: 2, year: 1492 }
    })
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

  it("dates its days of history as they were dated", () => {
    const dates = new Map(
      republican.build(context()).events.map((event) => [event.title, event.startDate])
    )
    expect(dates.get("Execution of Louis XVI")).toEqual({ day: 2, month: 4, year: 1 })
    expect(dates.get("Calendar adopted")).toEqual({ day: 14, month: 0, year: 2 })
    expect(dates.get("Fête de l'Être suprême")).toEqual({ day: 20, month: 8, year: 2 })
    expect(dates.get("Fall of Robespierre")).toEqual({ day: 9, month: 10, year: 2 })
    expect(dates.get("Royalist insurrection")).toEqual({ day: 13, month: 0, year: 4 })
    expect(dates.get("Coup of 18 Brumaire")).toEqual({ day: 18, month: 1, year: 8 })
    expect(dates.get("Coronation of Napoleon")).toEqual({ day: 11, month: 2, year: 13 })
    expect(dates.get("Back to the Gregorian calendar")).toEqual({ day: 11, month: 3, year: 14 })
  })

  it("keeps a festival on each complementary day, the sixth in leap years", () => {
    const calendar = republican.build(context({ locale: "fr" }))
    const festivals = calendar.events.filter((event) => event.startDate.month === 12)
    expect(festivals.map((event) => [event.title, event.startDate.day])).toEqual([
      ["Fête de la Vertu", 1],
      ["Fête du Génie", 2],
      ["Fête du Travail", 3],
      ["Fête de l'Opinion", 4],
      ["Fête des Récompenses", 5],
      ["Fête de la Révolution", 6]
    ])
    expect(festivals.every((event) => event.repeat?.unit === "year")).toBe(true)
    expect(daysInYear(festivals[5]!.startDate.year, frameOf(calendar))).toBe(366)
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

  it("keeps the setting's holidays, and its history up to the Treaty of Thronehold", () => {
    const fr = galifar.build(context({ locale: "fr" }))
    const byTitle = new Map(fr.events.map((event) => [event.title, event]))

    expect(byTitle.get("The Day of Mourning")).toMatchObject({
      startDate: { day: 20, month: 1, year: 994 },
      repeat: null
    })
    expect(byTitle.get("Treaty of Thronehold")).toMatchObject({
      startDate: { day: 11, month: 10, year: 996 },
      repeat: { unit: "year", every: 1 }
    })
    expect(byTitle.get("Fondation de Galifar")!.startDate).toEqual({ day: 1, month: 0, year: 1 })
    expect(byTitle.get("Long Shadows")).toMatchObject({
      startDate: { day: 26, month: 11, year: 1 },
      endDate: { day: 28, month: 11, year: 1 }
    })
    // The Silver Flame's holidays from the year after Tira Miron's sacrifice
    const silverFlame = fr.categories.findIndex((category) => category.name === "Silver Flame")
    expect(
      fr.events
        .filter((event) => event.category === silverFlame)
        .map((event) => event.startDate.year)
    ).toEqual([300, 300, 300])
  })
})

describe("random template", () => {
  const build = (seed: number, locale: TemplateLocale = "en") =>
    randomTemplate.build(context({ locale, random: seededRandom(seed) }))
  const within = (value: number, [min, max]: readonly [number, number]) =>
    value >= min && value <= max
  const seeds = Array.from({ length: 300 }, (_, seed) => seed)

  it("draws the same numbers from the same seed, in [0, 1)", () => {
    const a = seededRandom(42)
    const b = seededRandom(42)
    const draws = Array.from({ length: 1000 }, () => a())
    expect(draws).toEqual(Array.from({ length: 1000 }, () => b()))
    expect(draws.every((draw) => draw >= 0 && draw < 1)).toBe(true)
    expect(seededRandom(43)()).not.toBe(seededRandom(42)())
  })

  it("invents the same calendar from the same seed, another from another", () => {
    expect(build(7)).toEqual(build(7))
    expect(build(7)).not.toEqual(build(8))
  })

  it("always builds a calendar the API takes, within bounds", () => {
    for (const seed of seeds) {
      const calendar = build(seed, seed % 2 ? "fr" : "en")
      const label = `seed ${seed}`

      const parsed = postCalendarSchema.safeParse({ ...calendar, worldId: 1 })
      expect(parsed.error?.issues ?? [], label).toEqual([])
      expect(
        calendarMonthsIssues(
          calendar.months,
          calendar.leapRules,
          calendar.seasons,
          calendar.eras,
          calendar.today
        ),
        label
      ).toEqual([])
      expect(isCalendarDate(calendar.today, frameOf(calendar)), label).toBe(true)

      const regular = calendar.months.filter((month) => !month.kind)
      const festivals = calendar.months.filter((month) => month.kind === "extra")
      expect(within(regular.length, RANDOM_LIMITS.months), label).toBe(true)
      expect(within(festivals.length, RANDOM_LIMITS.festivals), label).toBe(true)
      const lengths = regular.map((month) => month.days)
      expect(Math.max(...lengths) - Math.min(...lengths), label).toBeLessThanOrEqual(
        2 * RANDOM_LIMITS.monthDaysSpread
      )
      expect(
        festivals.every((month) => within(month.days, RANDOM_LIMITS.festivalDays)),
        label
      ).toBe(true)
      expect(
        calendar.weekdays.length === 0 || within(calendar.weekdays.length, RANDOM_LIMITS.weekdays),
        label
      ).toBe(true)
      expect(areValidWeekdays(calendar.weekdays), label).toBe(true)
      expect(calendar.seasons, label).toHaveLength(4)
      expect(within(calendar.moons.length, RANDOM_LIMITS.moons), label).toBe(true)
      expect(within(calendar.today.year, RANDOM_LIMITS.year), label).toBe(true)

      // One name per thing: months, weekdays and moons never share one
      const names = [
        ...calendar.months.map((month) => month.name),
        ...calendar.weekdays,
        ...calendar.moons.map((moon) => moon.name)
      ].map((name) => name.toLowerCase())
      expect(new Set(names).size, label).toBe(names.length)
    }
  })

  it("varies from one calendar to the next", () => {
    const calendars = seeds.map((seed) => build(seed))
    const share = (test: (calendar: TemplateCalendar) => boolean) =>
      calendars.filter(test).length / calendars.length

    // Most have weeks, about half a leap day, some festivals, some several moons
    expect(share((calendar) => calendar.weekdays.length > 0)).toBeGreaterThan(0.6)
    expect(share((calendar) => calendar.weekdays.length > 0)).toBeLessThan(0.95)
    expect(share((calendar) => calendar.leapRules.length > 0)).toBeGreaterThan(0.3)
    expect(share((calendar) => calendar.leapRules.length > 0)).toBeLessThan(0.7)
    expect(share((calendar) => calendar.months.some((month) => month.kind))).toBeGreaterThan(0.3)
    expect(share((calendar) => calendar.moons.length > 1)).toBeGreaterThan(0.3)
  })

  it("always invents 10 to 20 sample events, which fit the calendar", () => {
    for (const seed of seeds) {
      const calendar = build(seed, seed % 2 ? "fr" : "en")
      const frame = frameOf(calendar)
      const label = `seed ${seed}`

      expect(calendar.events.length, label).toBeGreaterThanOrEqual(10)
      expect(calendar.events.length, label).toBeLessThanOrEqual(20)
      for (const event of calendar.events) {
        expect(
          eventDateIssues(event.startDate, event.endDate, frame, event.repeat),
          `${label}: ${event.title}`
        ).toEqual([])
      }

      // A festival on each festival day, a feast on each season's first day
      const starts = (month: number, day = 1) =>
        calendar.events.some(
          (event) => event.startDate.month === month && event.startDate.day === day
        )
      calendar.months.forEach((month, index) => {
        if (month.kind) expect(starts(index), label).toBe(true)
      })
      expect(
        calendar.seasons.every((season) => starts(season.month, season.day)),
        label
      ).toBe(true)

      // History in order, from the era's start to today
      const history = calendar.events.filter((event) => event.category === 1)
      const dates = [...history.map((event) => event.startDate), calendar.today]
      dates.slice(1).forEach((date, index) => {
        expect(compareRPGDates(dates[index]!, date), label).toBeLessThan(0)
      })
    }
  })

  it("names it in the user's language, and its era too", () => {
    const en = build(3)
    const fr = build(3, "fr")
    expect(en.name).toMatch(/^Calendar of [A-Z]\w+$/)
    expect(fr.name).toMatch(/^Calendrier (de |d')[A-Z]\w+$/)
    expect(en.eras[0]!.name).toMatch(/^Age of /)
    expect(fr.eras[0]!.name).toMatch(/^Âge (de |d')/)
    expect(fr.seasons.map((season) => season.name)).toEqual([
      "Printemps",
      "Été",
      "Automne",
      "Hiver"
    ])
    // Only words of the user's language differ
    expect(fr.months).toEqual(en.months)
    expect(fr.events.map((event) => event.startDate)).toEqual(
      en.events.map((event) => event.startDate)
    )
    expect(en.events.map((event) => event.title)).toContain(`The ${en.eras[0]!.name} begins`)
    expect(fr.events.map((event) => event.title)).toContain(`Début de l'${fr.eras[0]!.name}`)
  })
})
