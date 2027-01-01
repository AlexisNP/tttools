import { describe, expect, it } from "vitest"
import { postCalendarSchema, type Calendar } from "@@/models/CalendarConfig"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { CALENDAR_EXPORT_FORMAT, CALENDAR_EXPORT_VERSION } from "@@/models/CalendarExport"
import type { Category } from "@@/models/Category"
import { calendarTemplates } from "#shared/utils/calendar/templates"
import { seededRandom } from "#shared/utils/calendar/templates/random"
import type { TemplateCalendar } from "#shared/utils/calendar/templates/types"
import { fromCalendarExport, toCalendarExport } from "~/utils/calendar/calendarExport"

const now = new Date("2026-12-06T10:30:00.000Z")
const date = (day: number, month: number, year: number) => ({ day, month, year })

const feasts: Category = { id: 11, name: "Fêtes", color: "amber", hidden: false }
const notes: Category = { id: 12, name: "Notes du MJ", color: "black", hidden: true }

/** A calendar as the API gives it in full: ids, positions, and categories as objects */
const calendar: Calendar = {
  id: 4,
  shortId: "abc123",
  name: "Calendrier de Léïm",
  color: "emerald",
  state: "published",
  today: date(3, 1, 1492),
  // Stored out of order: the file lists them in calendar order
  months: [
    { id: 3, name: "Brumal", days: 30, position: 2 },
    { id: 1, name: "Jalen", days: 30, position: 0 },
    { id: 2, name: "Fête", days: 0, position: 1, kind: "extra", inWeek: false }
  ],
  weekdays: ["Lun", "Mar", "Mer"],
  weekStart: 2,
  leapRules: [{ month: 1, days: 1, every: 4, offset: 0 }],
  seasons: [
    { name: "Hiver", month: 2, color: "sky" },
    { name: "Été", month: 0, day: 10 }
  ],
  eras: [
    {
      name: "Âge des Lunes",
      acronym: "AL",
      start: date(1, 0, 1),
      resetYears: true,
      endsYear: false
    }
  ],
  categories: [feasts, notes],
  moons: [
    {
      id: 7,
      name: "Séluné",
      cycle: 30.44,
      shift: 3,
      rounding: "round",
      color: "#fefce8",
      shadowColor: "#334155",
      hidden: false
    },
    {
      id: 8,
      name: "Ruidus",
      cycle: 120,
      shift: 0,
      rounding: "floor",
      color: "#fecaca",
      shadowColor: "#7f1d1d",
      hidden: true
    }
  ],
  events: [
    {
      id: 21,
      title: "Fête des moissons",
      description: "<p>Du pain pour tous.</p>",
      location: "Halsdorf",
      startDate: date(12, 0, 3),
      endDate: date(14, 0, 3),
      repeat: { unit: "year", every: 1, until: null, count: null },
      category: feasts,
      secondaryCategories: [],
      hidden: false,
      orphaned: false
    },
    {
      id: 22,
      title: "Séance 1",
      startDate: date(3, 1, 1492),
      category: notes,
      hidden: false
    },
    { id: 23, title: "Complot", startDate: date(5, 2, 1491), hidden: true },
    {
      id: 24,
      title: "Jour disparu",
      startDate: date(1, 1, 1490),
      wiki: "https://leim.example/wiki/jour",
      orphaned: true
    }
  ] as CalendarEvent[],
  characters: [{ id: 31, shortId: "ilse", name: "Ilse", hidden: false, birth: date(12, 0, 1460) }],
  eventNb: [{ count: 4 }],
  world: { id: 9, name: "Léïm" } as Calendar["world"],
  createdAt: "2026-01-01T00:00:00Z"
}

/** The calendar with an event of a deleted month, and one ending before it starts */
const withLostEvents: Calendar = {
  ...calendar,
  events: [
    ...calendar.events,
    {
      id: 25,
      title: "Mois perdu",
      startDate: date(4, -1, 1490),
      endDate: date(6, -1, 1490),
      orphaned: true,
      removedMonths: { startDate: "Givre", endDate: "Givre" }
    },
    { id: 26, title: "À l'envers", startDate: date(20, 2, 1490), endDate: date(2, 0, 1490) }
  ]
}

describe("toCalendarExport", () => {
  const file = toCalendarExport(calendar, { withPrivate: true, now })

  it("says what the file is, its version and when it was made", () => {
    expect(file).toMatchObject({
      format: CALENDAR_EXPORT_FORMAT,
      version: CALENDAR_EXPORT_VERSION,
      exportedAt: "2026-12-06T10:30:00.000Z"
    })
  })

  it("keeps the calendar without ids, world, state or dates of its own", () => {
    expect(Object.keys(file.calendar)).toEqual([
      "name",
      "color",
      "today",
      "months",
      "weekdays",
      "weekStart",
      "leapRules",
      "seasons",
      "eras",
      "categories",
      "moons",
      "events"
    ])
    expect(JSON.stringify(file)).not.toMatch(/"id"|"position"|abc123|published/)
  })

  it("lists the months in calendar order, with a kind only for extra days", () => {
    expect(file.calendar.months).toEqual([
      { name: "Jalen", days: 30 },
      { name: "Fête", days: 0, kind: "extra", inWeek: false },
      { name: "Brumal", days: 30 }
    ])
  })

  it("keeps weeks, leap rules, seasons, eras and moons as they are", () => {
    expect(file.calendar).toMatchObject({
      today: date(3, 1, 1492),
      weekdays: ["Lun", "Mar", "Mer"],
      weekStart: 2,
      leapRules: calendar.leapRules,
      seasons: calendar.seasons,
      eras: calendar.eras
    })
    expect(file.calendar.moons.map(({ name }) => name)).toEqual(["Séluné", "Ruidus"])
    expect(file.calendar.moons[0]).not.toHaveProperty("id")
  })

  it("points each event to its category by index, with only the fields it has", () => {
    expect(file.calendar.categories).toEqual([
      { name: "Fêtes", color: "amber", hidden: false },
      { name: "Notes du MJ", color: "black", hidden: true }
    ])
    expect(file.calendar.events).toEqual([
      {
        title: "Fête des moissons",
        description: "<p>Du pain pour tous.</p>",
        location: "Halsdorf",
        startDate: date(12, 0, 3),
        endDate: date(14, 0, 3),
        repeat: { unit: "year", every: 1 },
        category: 0
      },
      { title: "Séance 1", startDate: date(3, 1, 1492), category: 1 },
      { title: "Complot", startDate: date(5, 2, 1491), hidden: true },
      {
        title: "Jour disparu",
        startDate: date(1, 1, 1490),
        wiki: "https://leim.example/wiki/jour",
        orphaned: true
      }
    ])
  })

  it("keeps the deleted months of an orphaned event, and leaves out broken events", () => {
    const events = toCalendarExport(withLostEvents, { withPrivate: true, now }).calendar.events

    expect(events.map(({ title }) => title)).not.toContain("À l'envers")
    expect(events.at(-1)).toEqual({
      title: "Mois perdu",
      startDate: date(4, -1, 1490),
      endDate: date(6, -1, 1490),
      orphaned: true,
      removedMonths: { startDate: "Givre", endDate: "Givre" }
    })
  })

  it("writes no deleted months for an event that is not orphaned", () => {
    const events = toCalendarExport(
      {
        ...calendar,
        events: [
          { title: "Retrouvé", startDate: date(1, 0, 3), removedMonths: { startDate: "Givre" } }
        ]
      },
      { withPrivate: true, now }
    ).calendar.events

    expect(events).toEqual([{ title: "Retrouvé", startDate: date(1, 0, 3) }])
  })

  it("gives a calendar without weeks an empty week starting on 0", () => {
    const { weekdays, weekStart } = toCalendarExport(
      { ...calendar, weekdays: undefined, weekStart: 3 },
      { withPrivate: true, now }
    ).calendar
    expect({ weekdays, weekStart }).toEqual({ weekdays: [], weekStart: 0 })
  })

  it("leaves out hidden categories, their events, hidden events and hidden moons for players", () => {
    const shared = toCalendarExport(calendar, { withPrivate: false, now }).calendar

    expect(shared.categories.map(({ name }) => name)).toEqual(["Fêtes"])
    expect(shared.moons.map(({ name }) => name)).toEqual(["Séluné"])
    expect(shared.events.map(({ title }) => title)).toEqual(["Fête des moissons", "Jour disparu"])
    expect(JSON.stringify(shared)).not.toMatch(/Notes du MJ|Séance 1|Complot|Ruidus/)
  })

  describe("of events with several categories", () => {
    const plots: Category = { id: 13, name: "Complots", color: "violet", hidden: false }
    const wars: Category = { id: 14, name: "Batailles", color: "red", hidden: false }
    const several: Calendar = {
      ...calendar,
      categories: [feasts, notes, plots, wars],
      events: [
        {
          title: "Noces sanglantes",
          startDate: date(1, 0, 3),
          category: wars,
          secondaryCategories: [{ ...plots, secret: true }, feasts, { ...notes, secret: true }]
        },
        {
          title: "Serment",
          startDate: date(2, 0, 3),
          category: null,
          secondaryCategories: [{ ...plots, secret: true }]
        },
        { title: "Trahison", startDate: date(3, 0, 3), category: plots, hidden: true }
      ]
    }

    it("keeps them all for the GM, and which are secret", () => {
      const { events } = toCalendarExport(several, { withPrivate: true, now }).calendar

      expect(events).toEqual([
        {
          title: "Noces sanglantes",
          startDate: date(1, 0, 3),
          category: 3,
          otherCategories: [
            { category: 2, secret: true },
            { category: 0 },
            { category: 1, secret: true }
          ]
        },
        {
          title: "Serment",
          startDate: date(2, 0, 3),
          otherCategories: [{ category: 2, secret: true }]
        },
        { title: "Trahison", startDate: date(3, 0, 3), hidden: true, category: 2 }
      ])
    })

    it("leaves secret ones out for players, their names too when no exported event shows them", () => {
      const shared = toCalendarExport(several, { withPrivate: false, now }).calendar

      expect(shared.categories.map(({ name }) => name)).toEqual(["Fêtes", "Batailles"])
      expect(shared.events).toEqual([
        {
          title: "Noces sanglantes",
          startDate: date(1, 0, 3),
          category: 1,
          otherCategories: [{ category: 0 }]
        },
        { title: "Serment", startDate: date(2, 0, 3) }
      ])
      expect(JSON.stringify(shared)).not.toMatch(/secret|Complots|Notes du MJ/)
    })

    it("keeps the name of a category players see on another event", () => {
      const seen = [...several.events.slice(0, 2), { ...several.events[2]!, hidden: false }]
      const shared = toCalendarExport(
        { ...several, events: seen },
        { withPrivate: false, now }
      ).calendar

      expect(shared.categories.map(({ name }) => name)).toEqual(["Fêtes", "Complots", "Batailles"])
      expect(shared.events[2]).toMatchObject({ title: "Trahison", category: 1 })
      expect(JSON.stringify(shared)).not.toContain("secret")
    })

    it("gives them back when the file is read", () => {
      const file = JSON.parse(JSON.stringify(toCalendarExport(several, { withPrivate: true, now })))
      expect(fromCalendarExport(file, 9)).toMatchObject({
        success: true,
        data: {
          events: [
            { category: 3, otherCategories: [{ category: 2, secret: true }, {}, {}] },
            {},
            {}
          ]
        }
      })
    })
  })

  it("keeps the links to characters, but only their names for players", () => {
    const linked = {
      ...calendar,
      events: [
        {
          ...calendar.events[0]!,
          description: '<p>With <span data-character="abcdefghijk">Ilse</span>.</p>'
        }
      ]
    }
    const description = (withPrivate: boolean) =>
      toCalendarExport(linked, { withPrivate, now }).calendar.events[0]!.description

    expect(description(true)).toBe(linked.events[0]!.description)
    expect(description(false)).toBe("<p>With Ilse.</p>")
  })
})

describe("fromCalendarExport", () => {
  /** The file as the import reads it: written out, then parsed back */
  const read = (file: unknown) => JSON.parse(JSON.stringify(file))
  const file = read(toCalendarExport(calendar, { withPrivate: true, now }))
  const paths = (result: ReturnType<typeof fromCalendarExport>) =>
    result.success ? [] : result.issues.map(({ path }) => path.join("."))

  it("gives the body that creates the calendar again, as a draft in the world chosen", () => {
    const result = fromCalendarExport(file, 31)

    expect(result.success).toBe(true)
    expect(result.success && result.data).toEqual(
      postCalendarSchema.parse({
        ...file.calendar,
        worldId: 31,
        state: "draft",
        listOnExplore: false
      })
    )
    expect(result.success && result.data).toMatchObject({
      name: "Calendrier de Léïm",
      worldId: 31,
      state: "draft",
      events: [
        { title: "Fête des moissons", category: 0, hidden: false, orphaned: false },
        { title: "Séance 1", category: 1 },
        { title: "Complot", hidden: true },
        { title: "Jour disparu", wiki: "https://leim.example/wiki/jour", orphaned: true }
      ]
    })
  })

  it("reads back an orphaned event's deleted months", () => {
    const result = fromCalendarExport(
      read(toCalendarExport(withLostEvents, { withPrivate: true, now })),
      31
    )

    expect(paths(result)).toEqual([])
    expect(result.success && result.data.events?.at(-1)).toMatchObject({
      title: "Mois perdu",
      orphaned: true,
      removedMonths: { startDate: "Givre", endDate: "Givre" }
    })
  })

  it("ignores a world, a state or an Explore listing the file's calendar would carry", () => {
    const result = fromCalendarExport(
      {
        ...file,
        calendar: { ...file.calendar, worldId: 2, state: "published", listOnExplore: true }
      },
      31
    )
    expect(result.success && result.data).toMatchObject({
      worldId: 31,
      state: "draft",
      listOnExplore: false
    })
  })

  it("refuses a file that is not a calendar file", () => {
    expect(paths(fromCalendarExport(null, 31))).toEqual([""])
    expect(paths(fromCalendarExport([], 31))).toEqual([""])
    expect(paths(fromCalendarExport({ ...file, format: "other" }, 31))).toEqual(["format"])
    expect(paths(fromCalendarExport({ ...file, calendar: "Léïm" }, 31))).toEqual(["calendar"])
  })

  it("refuses a file made by a newer version of the app", () => {
    const result = fromCalendarExport({ ...file, version: CALENDAR_EXPORT_VERSION + 1 }, 31)

    expect(result.success).toBe(false)
    expect(!result.success && result.issues).toEqual([
      expect.objectContaining({ path: ["version"], code: "too_big" })
    ])
  })

  it("refuses a calendar a new calendar could not be, where it goes wrong", () => {
    const calendar = file.calendar
    const broken = {
      ...file,
      calendar: {
        ...calendar,
        months: [],
        events: [
          { ...calendar.events[0], title: " " },
          { ...calendar.events[1], category: 5 }
        ]
      }
    }

    expect(paths(fromCalendarExport(broken, 31))).toEqual(
      expect.arrayContaining(["months", "events.0.title", "events.1.category"])
    )
  })

  it("refuses a wiki link that is not a web address", () => {
    const events = [{ ...file.calendar.events[3], wiki: "javascript:alert(1)" }]

    expect(
      paths(fromCalendarExport({ ...file, calendar: { ...file.calendar, events } }, 31))
    ).toEqual(["events.0.wiki"])
  })
})

/** A template's calendar as the API would give it back once created */
function stored(template: TemplateCalendar): Calendar {
  const categories = template.categories.map((category, index) => ({ id: index + 1, ...category }))
  return {
    ...template,
    id: 1,
    categories,
    moons: template.moons.map((moon, index) => ({ id: index + 1, ...moon })),
    events: template.events.map(({ category, ...event }, index) => ({
      ...event,
      id: index + 1,
      category: category == null ? undefined : categories[category]
    }))
  } as Calendar
}

/** A value without its null fields: the file leaves out what an event does not have */
const withoutNulls = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value, (_, field) => (field === null ? undefined : field)))

describe("templates through a file", () => {
  it.each(calendarTemplates.map((template) => [template.id, template] as const))(
    "%s comes back as it was created",
    (_, template) => {
      const built = template.build({ locale: "en", now, random: seededRandom(3) })
      const result = fromCalendarExport(
        JSON.parse(JSON.stringify(toCalendarExport(stored(built), { withPrivate: true, now }))),
        1
      )
      const created = postCalendarSchema.parse({ ...built, worldId: 1, listOnExplore: false })

      expect(result.success).toBe(true)
      if (!result.success) return
      const { months, ...imported } = result.data
      const { months: createdMonths, ...rest } = created

      expect(imported).toEqual(withoutNulls(rest))
      // Kinds and positions aside: the file only writes extra days' kind, and its order
      expect(
        months.map(({ name, days, kind, inWeek }) => [name, days, kind ?? "month", inWeek ?? true])
      ).toEqual(
        createdMonths.map(({ name, days, kind, inWeek }) => [
          name,
          days,
          kind ?? "month",
          inWeek ?? true
        ])
      )
    }
  )
})
