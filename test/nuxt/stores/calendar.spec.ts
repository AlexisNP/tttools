import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { nextTick } from "vue"
import { mockNuxtImport, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createPinia, setActivePinia } from "pinia"
import { getQuery, readBody } from "h3"
import type { Calendar } from "@@/models/CalendarConfig"
import { seriesOf, type CalendarEvent } from "@@/models/CalendarEvent"
import { eventCategories, type Category } from "@@/models/Category"
import type { RPGDate } from "@@/models/Date"
import { dateWriter } from "@@/server/utils/calendar/writtenDate"
import type { Era } from "@@/models/Era"
import type { Moon } from "@@/models/Moon"
import { MONTH_OCCURRENCES_MAX } from "~/stores/calendar/events"
import { calendar, character, claims, events, GM_ID, OTHER_USER_ID } from "../fixtures"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<ReturnType<typeof claims> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

function setup(data = calendar()) {
  const store = useCalendar()
  store.setActiveCalendar(data)
  return store
}

beforeEach(() => {
  setActivePinia(createPinia())
  user.value = null
  // the store keeps the viewed date in URL params: start each test from a clean URL
  window.history.replaceState({}, "", "/")
})

describe("setActiveCalendar", () => {
  it("loads months, events and categories", () => {
    const store = setup()

    expect(store.activeCalendar).toMatchObject({
      id: 42,
      name: "Test calendar",
      isPublic: true,
      gmId: GM_ID,
      worldId: 7,
      worldName: "Test world"
    })
    expect(store.sortedMonths.map((m) => m.name)).toEqual(["Primo", "Secundo", "Tertio"])
    expect(store.monthsPerYear).toBe(3)
    expect(store.getYearDays(5)).toBe(89)
    expect(store.categories).toHaveLength(3)
  })

  it("starts on the calendar's today", () => {
    const store = setup()

    expect(store.defaultDate).toEqual({ day: 10, month: 1, year: 5 })
    expect(store.selectedDate).toEqual({ day: 10, month: 1, year: 5 })
    expect(store.sidebarDate).toEqual({ day: 10, month: 1, year: 5 })
    expect(store.currentRPGDate).toEqual({ day: 10, month: 1, year: 5 })
  })

  it("is public only when published in a published world", () => {
    const world = { name: "Test world", gmId: GM_ID }

    expect(setup(calendar({ state: "draft" })).activeCalendar?.isPublic).toBe(false)
    setActivePinia(createPinia())
    expect(setup(calendar({ world: { ...world, state: "draft" } })).activeCalendar?.isPublic).toBe(
      false
    )
    setActivePinia(createPinia())
    expect(setup(calendar({ world })).activeCalendar?.isPublic).toBe(false)
  })

  it("says whether its owner lists it on Explore, and not when it is not told", () => {
    expect(setup(calendar({ listOnExplore: true })).activeCalendar?.listOnExplore).toBe(true)
    setActivePinia(createPinia())
    expect(setup().activeCalendar?.listOnExplore).toBe(false)
  })

  it("is not public while it or its world is hidden by moderation", () => {
    const moderation = { hiddenAt: "2026-12-19T10:00:00Z" }

    expect(setup(calendar({ moderation })).activeCalendar?.isPublic).toBe(false)
    setActivePinia(createPinia())
    const world = { name: "Test world", gmId: GM_ID, state: "published" as const, moderation }
    expect(setup(calendar({ world })).activeCalendar?.isPublic).toBe(false)
  })

  it("loads a calendar for its dates only, without its events", () => {
    const store = useCalendar()
    store.setDatesCalendar(calendar())
    expect(store.activeCalendar).toMatchObject({ id: 42, datesOnly: true })
    expect(store.getMonthName(1)).toBe("Secundo")
    expect(store.baseEvents).toEqual([])
    expect(store.categories).toEqual([])

    store.setActiveCalendar(calendar())
    expect(store.activeCalendar?.datesOnly).toBe(false)
    expect(store.baseEvents.length).toBeGreaterThan(0)
  })

  it("ignores a calendar without id", () => {
    const store = setup(calendar({ id: undefined }))

    expect(store.activeCalendar).toBeNull()
  })
})

describe("viewed date in the URL", () => {
  const url = () => window.location.search

  it("opens on the date the URL gives, selected and in the sidebar", () => {
    window.history.replaceState({}, "", "/?day=5&month=2&year=7")
    const store = setup()

    expect(store.currentRPGDate).toEqual({ day: 5, month: 2, year: 7 })
    expect(store.selectedDate).toEqual({ day: 5, month: 2, year: 7 })
    expect(store.sidebarDate).toEqual({ day: 5, month: 2, year: 7 })
  })

  it("selects the month's last day for a linked day past its end", () => {
    window.history.replaceState({}, "", "/?day=40&month=1&year=7")
    const store = setup()

    expect(store.selectedDate).toEqual({ day: 28, month: 1, year: 7 })
    expect(store.sidebarDate).toEqual({ day: 28, month: 1, year: 7 })
    expect(store.urlSelectedDate()).toEqual({ day: 28, month: 1, year: 7 })
  })

  it("takes the first day of a month and year given without a day, selecting today", () => {
    window.history.replaceState({}, "", "/?month=0&year=-3")
    const store = setup()

    expect(store.currentRPGDate).toEqual({ day: 1, month: 0, year: -3 })
    expect(store.selectedDate).toEqual({ day: 10, month: 1, year: 5 })
    expect(store.sidebarDate).toEqual({ day: 10, month: 1, year: 5 })
  })

  it.each([
    ["a month the calendar does not have", "/?day=1&month=3&year=5"],
    ["no year", "/?day=1&month=2"],
    ["numbers that are not whole", "/?day=1&month=1.5&year=5"],
    ["words", "/?day=one&month=two&year=five"],
    ["a day before the first", "/?day=0&month=2&year=5"],
    ["a year past the limit", "/?day=1&month=1&year=1000001"],
    ["a year past the limit, backwards", "/?day=1&month=1&year=-1000001"],
    ["the largest whole number as its year", "/?day=1&month=1&year=9007199254740991"]
  ])("opens on today for a URL with %s", (_, path) => {
    window.history.replaceState({}, "", path)
    const store = setup()

    expect(store.currentRPGDate).toEqual({ day: 10, month: 1, year: 5 })
    expect(store.selectedDate).toEqual({ day: 10, month: 1, year: 5 })
    expect(store.sidebarDate).toEqual({ day: 10, month: 1, year: 5 })
    expect(store.urlSelectedDate()).toBeUndefined()
  })

  it("leaves the URL alone as the calendar opens, and keeps the view in it as it moves", () => {
    const store = setup()
    expect(url()).toBe("")

    store.incrementViewMonth()
    expect(url()).toBe("?day=10&month=2&year=5")
    store.incrementViewYear()
    expect(url()).toBe("?day=10&month=2&year=6")
    store.jumpToDate({ day: 3, month: 0, year: 1 })
    expect(url()).toBe("?day=3&month=0&year=1")
  })

  it("keeps the URL's other params and Vue Router's state, without adding a history entry", () => {
    window.history.replaceState({ position: 4, current: "/?tab=events" }, "", "/?tab=events")
    const store = setup()
    const entries = window.history.length

    store.incrementViewMonth()
    expect(url()).toBe("?tab=events&day=10&month=2&year=5")
    expect(window.history.state).toEqual({
      position: 4,
      current: "/?tab=events&day=10&month=2&year=5"
    })
    expect(window.history.length).toBe(entries)
  })

  it("selects the day of a new link to the calendar already open", () => {
    const store = setup()
    store.selectLinkedDay()
    expect(store.selectedDate).toEqual({ day: 10, month: 1, year: 5 })

    window.history.replaceState({}, "", "/?day=12&month=2&year=7")
    store.selectLinkedDay()
    expect(store.selectedDate).toEqual({ day: 12, month: 2, year: 7 })
    expect(store.sidebarDate).toEqual({ day: 12, month: 2, year: 7 })
  })

  it("keeps the view when the same calendar is set again, as after an edit", () => {
    const store = setup()
    store.incrementViewMonth()

    store.setActiveCalendar(calendar({ name: "Renamed" }))
    expect(store.currentRPGDate).toMatchObject({ month: 2, year: 5 })
  })

  it("opens another calendar on its own today, not on the last one's view", () => {
    const store = setup()
    store.incrementViewYear(10)
    // Another page, whose URL has no date
    window.history.replaceState({}, "", "/")

    store.setActiveCalendar(calendar({ id: 43, today: { day: 2, month: 0, year: 300 } }))
    expect(store.currentRPGDate).toEqual({ day: 2, month: 0, year: 300 })
  })
})

describe("sidebar date", () => {
  it("follows the selected day, without selecting anything itself", () => {
    const store = setup()

    store.selectDate({ day: 3, month: 2, year: 5 })
    expect(store.sidebarDate).toEqual({ day: 3, month: 2, year: 5 })

    store.setSidebarDate({ day: 20, month: 0, year: 9 })
    expect(store.sidebarDate).toEqual({ day: 20, month: 0, year: 9 })
    expect(store.selectedDate).toEqual({ day: 3, month: 2, year: 5 })
    expect(store.currentRPGDate).toMatchObject({ month: 1, year: 5 })

    store.jumpToDate(store.sidebarDate)
    expect(store.selectedDate).toEqual({ day: 20, month: 0, year: 9 })
    expect(store.currentRPGDate).toEqual({ day: 20, month: 0, year: 9 })

    store.jumpToDefaultDate()
    expect(store.sidebarDate).toEqual({ day: 10, month: 1, year: 5 })
  })

  it("stays as it is on a jump asked to keep it", () => {
    const store = setup()

    store.jumpToDate({ day: 3, month: 2, year: 7 }, { keepSidebarDate: true })
    expect(store.currentRPGDate).toEqual({ day: 3, month: 2, year: 7 })
    expect(store.selectedDate).toEqual({ day: 3, month: 2, year: 7 })
    expect(store.sidebarDate).toEqual({ day: 10, month: 1, year: 5 })
  })

  it("is always a date that exists", () => {
    const store = setup()

    store.setSidebarDate({ day: 31, month: 1, year: 5 })
    expect(store.sidebarDate).toEqual({ day: 28, month: 1, year: 5 })
    // Numeric strings from form inputs
    store.setSidebarDate({ day: "4", month: "2", year: "-1" } as unknown as RPGDate)
    expect(store.sidebarDate).toEqual({ day: 4, month: 2, year: -1 })
  })

  it("keeps both dates when the same calendar is set again, fitted to its new months", () => {
    const store = setup()
    store.selectDate({ day: 30, month: 0, year: 5 })
    store.setSidebarDate({ day: 29, month: 0, year: 8 })

    const shorterPrimo = calendar().months.map((month) =>
      month.name === "Primo" ? { ...month, days: 25 } : month
    )
    store.setActiveCalendar(calendar({ months: shorterPrimo }))
    expect(store.selectedDate).toEqual({ day: 25, month: 0, year: 5 })
    expect(store.sidebarDate).toEqual({ day: 25, month: 0, year: 8 })
  })

  it("starts another calendar on its own today", () => {
    const store = setup()
    store.selectDate({ day: 30, month: 0, year: 5 })

    store.setActiveCalendar(calendar({ id: 43, today: { day: 2, month: 0, year: 300 } }))
    expect(store.selectedDate).toEqual({ day: 2, month: 0, year: 300 })
    expect(store.sidebarDate).toEqual({ day: 2, month: 0, year: 300 })
  })

  it("moves dates by days, weeks, months and years in the calendar's frame", () => {
    const store = setup(calendar({ weekdays: ["Un", "Deux", "Trois", "Quatre", "Cinq"] }))
    const today = store.defaultDate

    expect(store.shiftDate(today, { amount: 20, unit: "days" })).toEqual({
      day: 2,
      month: 2,
      year: 5
    })
    // Weeks of 5 days
    expect(store.shiftDate(today, { amount: -2, unit: "weeks" })).toEqual({
      day: 30,
      month: 0,
      year: 5
    })
    expect(store.shiftDate({ day: 30, month: 0, year: 5 }, { amount: 1, unit: "months" })).toEqual({
      day: 28,
      month: 1,
      year: 5
    })
    expect(store.shiftDate(today, { amount: -10, unit: "years" })).toEqual({
      day: 10,
      month: 1,
      year: -5
    })
  })

  describe("share link", () => {
    it("links to the public page, on the date", () => {
      const store = setup(calendar({ shortId: "abc123" }))

      expect(store.getShareUrl({ day: 5, month: 2, year: -7 })).toBe(
        `${window.location.origin}/calendars/abc123?day=5&month=2&year=-7`
      )
    })

    it("gives the GM the public page's link too", () => {
      user.value = claims(GM_ID)
      const store = setup(calendar({ shortId: "abc123" }))

      expect(store.isReadOnly).toBe(false)
      expect(store.getShareUrl(store.sidebarDate)).toBe(
        `${window.location.origin}/calendars/abc123?day=10&month=1&year=5`
      )
    })

    it("has no link without a calendar or its public id", () => {
      expect(useCalendar().getShareUrl({ day: 1, month: 0, year: 0 })).toBeUndefined()
      expect(setup().getShareUrl({ day: 1, month: 0, year: 0 })).toBeUndefined()
    })
  })
})

describe("weeks", () => {
  const weeks = { weekdays: ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"], weekStart: 3 }

  it("loads the calendar's weeks", () => {
    const store = setup(calendar(weeks))

    expect(store.weekdays).toEqual(weeks.weekdays)
    expect(store.weekStart).toBe(3)
    expect(store.weekLength).toBe(7)
    expect(store.hasWeeks).toBe(true)
  })

  it("has no weeks when the calendar has none, or does not say", () => {
    for (const data of [calendar({ weekdays: [], weekStart: 0 }), calendar()]) {
      const store = setup(data)

      expect(store.hasWeeks).toBe(false)
      expect(store.weekLength).toBe(0)
      expect(store.weekStart).toBe(0)
      expect(store.getWeekday({ day: 1, month: 0, year: 0 })).toBeNull()
      expect(store.getWeekdayName({ day: 1, month: 0, year: 0 })).toBe("")
    }
  })

  it("tells the weekday of a date, across months and years", () => {
    const store = setup(calendar(weeks))

    // Year 0 starts on Jeu, and weeks run on: 30 days in Primo, 89 in a year
    expect(store.getWeekdayName({ day: 1, month: 0, year: 0 })).toBe("Jeu")
    expect(store.getWeekday({ day: 2, month: 0, year: 0 })).toBe(4)
    expect(store.getWeekdayName({ day: 1, month: 1, year: 0 })).toBe("Sam")
    expect(store.getWeekdayName({ day: 1, month: 0, year: 1 })).toBe("Mar")
    expect(store.getWeekdayName({ day: 31, month: 2, year: -1 })).toBe("Mer")
  })

  it("forgets the weeks of the previous calendar", () => {
    const store = setup(calendar(weeks))
    store.setActiveCalendar(calendar({ id: 43 }))

    expect(store.hasWeeks).toBe(false)
    expect(store.weekStart).toBe(0)
  })
})

describe("read-only status", () => {
  it("is read-only for visitors", () => {
    expect(setup().isReadOnly).toBe(true)
  })

  it("is editable by the calendar's GM", () => {
    user.value = claims(GM_ID)

    expect(setup().isReadOnly).toBe(false)
  })

  it("is read-only for other users", () => {
    user.value = claims(OTHER_USER_ID)

    expect(setup().isReadOnly).toBe(true)
  })
})

describe("navigation", () => {
  it("moves month by month and rolls over to the next year", () => {
    const store = setup()

    store.incrementViewMonth()
    expect(store.currentRPGDate).toMatchObject({ month: 2, year: 5 })

    store.incrementViewMonth()
    expect(store.currentRPGDate).toMatchObject({ month: 0, year: 6 })
  })

  it("rolls back to the previous year", () => {
    const store = setup()

    store.decrementViewMonth()
    store.decrementViewMonth()
    expect(store.currentRPGDate).toMatchObject({ month: 2, year: 4 })
  })

  it("moves by several years", () => {
    const store = setup()

    store.incrementViewYear(10)
    expect(store.currentRPGDate.year).toBe(15)
    store.decrementViewYear()
    expect(store.currentRPGDate.year).toBe(14)
  })

  it("ignores a month outside the year", () => {
    const store = setup()

    store.setViewMonth(3)
    store.setViewMonth(-1)
    expect(store.currentRPGDate.month).toBe(1)

    store.setViewMonth(2)
    expect(store.currentRPGDate.month).toBe(2)
  })

  it("jumps to a date and back to today", () => {
    const store = setup()

    store.jumpToDate({ day: 3, month: 2, year: 7 })
    expect(store.currentRPGDate).toEqual({ day: 3, month: 2, year: 7 })
    expect(store.selectedDate).toEqual({ day: 3, month: 2, year: 7 })

    store.jumpToDefaultDate()
    expect(store.currentRPGDate).toEqual({ day: 10, month: 1, year: 5 })
  })
})

describe("leap days and extra days", () => {
  // Primo, the Feast (a day every 4 years, outside the week), Secundo (29 days every 4
  // years), Tertio; today is 10 Secundo 5
  const leapCalendar = (overrides: Partial<Calendar> = {}) =>
    calendar({
      today: { day: 10, month: 2, year: 5 },
      months: [
        { id: 1, name: "Primo", days: 30, position: 0 },
        { id: 4, name: "Feast", days: 0, position: 1, kind: "extra", inWeek: false },
        { id: 2, name: "Secundo", days: 28, position: 2 },
        { id: 3, name: "Tertio", days: 31, position: 3 }
      ],
      leapRules: [
        { month: 1, days: 1, every: 4, offset: 0 },
        { month: 2, days: 1, every: 4, offset: 0 }
      ],
      ...overrides
    })

  it("knows month and year lengths, and leap years", () => {
    const store = setup(leapCalendar())

    expect([store.getMonthDays(1, 4), store.getMonthDays(2, 4)]).toEqual([1, 29])
    expect([store.getMonthDays(1, 5), store.getMonthDays(2, 5)]).toEqual([0, 28])
    expect([store.getYearDays(4), store.getYearDays(5)]).toEqual([91, 89])
    expect([store.isLeapYear(4), store.isLeapYear(5)]).toEqual([true, false])
  })

  it("lists the months that have days each year", () => {
    const store = setup(leapCalendar())
    const brief = (year: number) =>
      store.getVisibleMonths(year).map(({ month, index, days }) => `${index}:${month.name}:${days}`)

    expect(brief(4)).toEqual(["0:Primo:30", "1:Feast:1", "2:Secundo:29", "3:Tertio:31"])
    expect(brief(5)).toEqual(["0:Primo:30", "2:Secundo:28", "3:Tertio:31"])
  })

  it("passes over extra days in the years without them", () => {
    const store = setup(leapCalendar())

    store.decrementViewMonth()
    expect(store.currentRPGDate).toMatchObject({ month: 0, year: 5 })
    store.decrementViewMonth()
    expect(store.currentRPGDate).toMatchObject({ month: 3, year: 4 })
    store.decrementViewMonth()
    store.decrementViewMonth()
    expect(store.currentRPGDate).toMatchObject({ month: 1, year: 4 })
    expect(store.currentMonthDays).toBe(1)
    store.incrementViewMonth()
    expect(store.currentRPGDate).toMatchObject({ month: 2, year: 4 })
    expect(store.currentMonthDays).toBe(29)
  })

  it("leaves extra days missing from the year the view moves to for the next month", () => {
    const store = setup(leapCalendar())
    store.jumpToDate({ day: 1, month: 1, year: 8 })

    store.incrementViewYear()
    expect(store.currentRPGDate).toMatchObject({ month: 2, year: 9 })
    store.incrementViewYear(3)
    expect(store.currentRPGDate).toMatchObject({ month: 2, year: 12 })
  })

  it("only moves to extra days in the years that have them", () => {
    const store = setup(leapCalendar())

    store.setViewMonth(1)
    expect(store.currentRPGDate.month).toBe(2)
    store.decrementViewYear()
    store.setViewMonth(1)
    expect(store.currentRPGDate).toMatchObject({ month: 1, year: 4 })
  })

  it("does not open on extra days missing from the linked year", () => {
    window.history.replaceState({}, "", "/?day=1&month=1&year=5")
    const store = setup(leapCalendar())

    expect(store.currentRPGDate).toMatchObject({ month: 2, year: 5 })
  })

  it("names no weekday for days outside the week, and keeps the week going after them", () => {
    const store = setup(
      leapCalendar({ weekdays: ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"], weekStart: 0 })
    )

    expect(store.getWeekdayName({ day: 1, month: 1, year: 4 })).toBe("")
    expect(store.getFormattedDateTitle({ day: 1, month: 1, year: 4 }, true)).toBe("1 Feast 4")
    const lastOfPrimo = store.getWeekday({ day: 30, month: 0, year: 4 })!
    expect(store.getWeekday({ day: 1, month: 2, year: 4 })).toBe((lastOfPrimo + 1) % 7)
  })
})

describe("seasons", () => {
  // Primo, Secundo, Tertio; today is 10 Secundo 5
  const seasons = [
    { name: "Été", month: 1 },
    { name: "Hiver", month: 2 }
  ]

  it("has no seasons when the calendar has none", () => {
    const store = setup()

    expect(store.seasons).toEqual([])
    expect(store.hasSeasons).toBe(false)
    expect(store.getSeason({ month: 0, day: 1 })).toBeUndefined()
    expect(store.currentSeason).toBeUndefined()
  })

  it("loads the seasons in the order they start", () => {
    const store = setup(calendar({ seasons: seasons.toReversed() }))

    expect(store.seasons).toEqual(seasons)
    expect(store.hasSeasons).toBe(true)
  })

  it("knows each month's season, the last one running on into the next year", () => {
    const store = setup(calendar({ seasons }))

    expect([0, 1, 2].map((month) => store.getSeason({ month, day: 1 })?.name)).toEqual([
      "Hiver",
      "Été",
      "Hiver"
    ])
  })

  it("changes season on the day one starts, mid-month", () => {
    const store = setup(calendar({ seasons: [seasons[0]!, { name: "Hiver", month: 2, day: 15 }] }))

    expect(store.getSeason({ month: 2, day: 14 })?.name).toBe("Été")
    expect(store.getSeason({ month: 2, day: 15 })?.name).toBe("Hiver")
    expect(store.getSeason({ month: 0, day: 1 })?.name).toBe("Hiver")
  })

  it("follows the viewed month", () => {
    const store = setup(calendar({ seasons }))
    expect(store.currentSeason?.name).toBe("Été")

    store.incrementViewMonth()
    expect(store.currentSeason?.name).toBe("Hiver")
    store.incrementViewMonth()
    expect(store.currentRPGDate).toMatchObject({ month: 0, year: 6 })
    expect(store.currentSeason?.name).toBe("Hiver")
    store.incrementViewMonth()
    expect(store.currentSeason?.name).toBe("Été")
  })

  describe("season starts", () => {
    const midMonth = [
      { name: "Été", month: 1 },
      { name: "Hiver", month: 2, day: 15 }
    ]
    const starts = (list: { season: { name: string }; day: number }[]) =>
      list.map(({ season, day }) => [season.name, day])

    it("lists the seasons starting during a month, on day 1 or later", () => {
      const store = setup(calendar({ seasons: midMonth }))

      expect(starts(store.getSeasonStarts(0, 5))).toEqual([])
      expect(starts(store.getSeasonStarts(1, 5))).toEqual([["Été", 1]])
      expect(starts(store.getSeasonStarts(2, 5))).toEqual([["Hiver", 15]])
    })

    it("lists several starts in one month in order, and none for a lone season", () => {
      const store = setup(
        calendar({
          seasons: [
            { name: "C", month: 2, day: 20 },
            { name: "A", month: 0 },
            { name: "B", month: 2, day: 2 }
          ]
        })
      )
      expect(starts(store.getSeasonStarts(2, 5))).toEqual([
        ["B", 2],
        ["C", 20]
      ])

      const lone = setup(calendar({ seasons: [{ name: "A", month: 1, day: 5 }] }))
      expect(lone.getSeasonStarts(1, 5)).toEqual([])
    })

    it("starts a season the day after a day the month lacks that year", () => {
      // Secundo has 29 days every 4 years
      const store = setup(
        calendar({
          leapRules: [{ month: 1, days: 1, every: 4, offset: 0 }],
          seasons: [
            { name: "Hiver", month: 0 },
            { name: "Printemps", month: 1, day: 29 }
          ]
        })
      )

      expect(starts(store.getSeasonStarts(1, 4))).toEqual([["Printemps", 29]])
      expect(starts(store.getSeasonStarts(2, 4))).toEqual([])
      expect(starts(store.getSeasonStarts(1, 5))).toEqual([])
      expect(starts(store.getSeasonStarts(2, 5))).toEqual([["Printemps", 1]])
    })

    it("follows the viewed month", () => {
      const store = setup(calendar({ seasons: midMonth }))
      expect(starts(store.currentSeasonStarts)).toEqual([["Été", 1]])

      store.incrementViewMonth()
      expect(store.currentSeason?.name).toBe("Été")
      expect(starts(store.currentSeasonStarts)).toEqual([["Hiver", 15]])
    })
  })
})

describe("eras", () => {
  // Primo, Secundo, Tertio; today is 10 Secundo 5. The Moons count their years from year 3, and
  // end on 12 Secundo 5 with the year: Tertio 5 never happens. The New Age starts year 6 as 1 AN.
  const moons: Era = {
    name: "Âge des Lunes",
    acronym: "AL",
    start: { day: 1, month: 0, year: 3 },
    end: { day: 12, month: 1, year: 5 },
    resetYears: true,
    endsYear: true
  }
  const newAge: Era = {
    name: "Nouvel Âge",
    acronym: "AN",
    start: { day: 1, month: 0, year: 6 },
    resetYears: true,
    endsYear: false
  }
  const withEras = (eras: Era[] = [newAge, moons], overrides: Partial<Calendar> = {}) =>
    setup(calendar({ eras, ...overrides }))

  it("has no eras when the calendar has none, and shows plain years", () => {
    const store = setup()

    expect(store.eras).toEqual([])
    expect(store.hasEras).toBe(false)
    expect(store.formatYear({ day: 1, month: 0, year: 5 })).toBe("5")
    expect(store.getEraMarks(1, 5)).toEqual([])
  })

  it("loads the eras in the order they start, with their year counts", () => {
    const store = withEras()

    expect(store.eras).toEqual([moons, newAge])
    expect(store.hasEras).toBe(true)
    expect(store.spans.map(({ era, offset }) => [era.acronym, offset])).toEqual([
      ["AL", 2],
      ["AN", 5]
    ])
  })

  it("shows years in their era's count, and plain years outside every era", () => {
    const store = withEras()

    expect(store.getFormattedDateTitle({ day: 3, month: 0, year: 4 }, true)).toBe("3 Primo 2 AL")
    expect(store.getFormattedDateTitle({ day: 3, month: 0, year: 4 })).toBe("Primo 2 AL")
    expect(store.getFormattedDateTitle({ day: 3, month: 0, year: 2 }, true)).toBe("3 Primo 2")
    expect(store.getFormattedDateTitle({ day: 1, month: 0, year: 6 }, true)).toBe("1 Primo 1 AN")
    expect(store.getEraYear({ day: 12, month: 1, year: 5 })).toMatchObject({ year: 3 })
  })

  it("removes the days after an era ending its year early", () => {
    const store = withEras()

    expect(store.getMonthDays(1, 5)).toBe(12)
    expect(store.getMonthDays(2, 5)).toBe(0)
    expect(store.getYearDays(5)).toBe(42)
    expect(store.getVisibleMonths(5).map(({ index, days }) => [index, days])).toEqual([
      [0, 30],
      [1, 12]
    ])
    expect(store.isLeapYear(5)).toBe(false)
  })

  it("goes from the era's last month straight to the next year, and back", () => {
    const store = withEras()

    store.incrementViewMonth()
    expect(store.currentRPGDate).toMatchObject({ month: 0, year: 6 })
    store.decrementViewMonth()
    expect(store.currentRPGDate).toMatchObject({ month: 1, year: 5 })
  })

  it("leaves a month the era removes for the last one left, from a link or a year change", () => {
    window.history.replaceState({}, "", "/?day=3&month=2&year=5")
    const store = withEras()
    expect(store.currentRPGDate).toMatchObject({ month: 1, year: 5 })

    store.setViewMonth(2)
    expect(store.currentRPGDate.month).toBe(1)

    store.incrementViewYear()
    store.setViewMonth(2)
    store.decrementViewYear()
    expect(store.currentRPGDate).toMatchObject({ month: 1, year: 5 })
  })

  it("titles views with every year count they show", async () => {
    // Without a cut, the New Age starts the day after the Moons end, mid-month
    const store = withEras([
      { ...moons, endsYear: false },
      { ...newAge, start: { day: 13, month: 1, year: 5 } }
    ])
    const titles = () =>
      (["month", "year"] as const).map((view) => {
        store.setViewType(view)
        return store.currentDate.currentDateTitle
      })

    expect(titles()).toEqual(["Secundo 3 AL · 1 AN", "Year 3 AL · 1 AN"])
    store.setViewType("month")
    store.decrementViewMonth()
    expect(store.currentDate.currentDateTitle).toBe("Primo 3 AL")
  })

  it("titles a period after an era ending without a next one with the plain year", () => {
    const store = withEras([{ ...moons, endsYear: false }])

    expect(store.currentDate.currentDateTitle).toBe("Secundo 3 AL · 5")
    expect(
      store.getEraYears({ day: 1, month: 0, year: 5 }, { day: 31, month: 2, year: 5 })
    ).toEqual([
      expect.objectContaining({ year: 3, from: { day: 1, month: 0, year: 5 } }),
      { year: 5, span: undefined, from: { day: 13, month: 1, year: 5 } }
    ])
  })

  it("marks the days eras start and end on", () => {
    const store = withEras()
    const marks = (month: number, year: number) =>
      store.getEraMarks(month, year).map(({ span, day, kind }) => [span.era.acronym, day, kind])

    expect(marks(1, 5)).toEqual([["AL", 12, "end"]])
    expect(marks(0, 6)).toEqual([["AN", 1, "start"]])
    expect(marks(0, 3)).toEqual([["AL", 1, "start"]])
    expect(marks(0, 4)).toEqual([])
    expect(store.currentEraMarks.map(({ day, kind }) => [day, kind])).toEqual([[12, "end"]])
  })

  it("puts an era's end before the next one's start on the same day", () => {
    const store = withEras([
      { ...moons, end: { day: 12, month: 1, year: 5 }, endsYear: false },
      { ...newAge, start: { day: 13, month: 1, year: 5 }, end: { day: 13, month: 1, year: 5 } },
      { ...newAge, acronym: "AC", start: { day: 14, month: 1, year: 5 } }
    ])

    expect(
      store.getEraMarks(1, 5).map(({ span, day, kind }) => [span.era.acronym, day, kind])
    ).toEqual([
      ["AL", 12, "end"],
      ["AN", 13, "end"],
      ["AN", 13, "start"],
      ["AC", 14, "start"]
    ])
  })

  it("leaves orphaned events out, as their dates would land on other days", async () => {
    const removed: CalendarEvent = {
      id: 10,
      title: "Lost",
      startDate: { day: 20, month: 1, year: 5 }
    }
    const endRemoved: CalendarEvent = {
      id: 11,
      title: "Cut short",
      startDate: { day: 11, month: 1, year: 5 },
      endDate: { day: 2, month: 2, year: 5 }
    }
    const store = withEras(undefined, { events: [...events(), removed, endRemoved] })
    await nextTick()

    // Oldest first
    expect(store.orphanedEvents.map((e) => e.title)).toEqual(["Cut short", "Lost"])
    expect(store.allEvents.map((e) => e.title)).not.toContain("Lost")
    expect(store.allEvents.map((e) => e.title)).not.toContain("Cut short")
    expect(store.currentEvents.map((e) => e.title)).toEqual(["Long war", "Harvest"])

    // Without the cut, their dates exist again
    store.eras = []
    expect(store.orphanedEvents).toEqual([])
    expect(store.allEvents).toHaveLength(7)
  })
})

describe("moons", () => {
  // Today is 10 Secundo 5: day 5 × 89 + 30 + 9 = 484 since 1 Primo 0
  const semetos: Moon = {
    id: 1,
    name: "Semetos",
    cycle: 10,
    shift: 0,
    rounding: "floor",
    color: "#fefce8",
    shadowColor: "#5b5e3c",
    hidden: false
  }
  const nox: Moon = { ...semetos, id: 2, name: "Nox", cycle: 8, rounding: "round", hidden: true }

  it("has no moons when the calendar was loaded without them", () => {
    const store = setup()

    expect(store.moons).toEqual([])
    expect(store.hasMoons).toBe(false)
    expect(store.getMoonPhases(store.defaultDate)).toEqual([])
  })

  it("gives each moon's phase on a day, in the order the moons are shown", () => {
    const store = setup(calendar({ moons: [semetos, nox] }))

    expect(store.hasMoons).toBe(true)
    // Semetos: 484 % 10 = 4 days, 3.2 eighths, floored. Nox: 484 % 8 = 4 days, a full moon
    expect(
      store.getMoonPhases(store.defaultDate).map(({ moon, phase }) => [moon.name, phase])
    ).toEqual([
      ["Semetos", { index: 3, name: "waxingGibbous", age: 4 }],
      ["Nox", { index: 4, name: "full", age: 4 }]
    ])
    // 1 Secundo 5 is day 475
    expect(
      store.getMoonPhases({ day: 1, month: 1, year: 5 }).map(({ phase }) => phase.name)
    ).toEqual(["full", "waxingGibbous"])
  })

  it("loads the moons again with the calendar", () => {
    const store = setup(calendar({ moons: [semetos, nox] }))
    store.setActiveCalendar(calendar({ moons: [nox] }))

    expect(store.moons.map((moon) => moon.name)).toEqual(["Nox"])
  })
})

describe("display options", () => {
  const moon = (id: number, name: string, hidden = false): Moon => ({
    id,
    name,
    cycle: 10,
    shift: 0,
    rounding: "round",
    color: "#fefce8",
    shadowColor: "#334155",
    hidden
  })
  const withMoons = (overrides: Partial<Calendar> = {}) =>
    calendar({ moons: [moon(1, "Semetos"), moon(2, "Nox", true)], ...overrides })
  const moonNames = (store: ReturnType<typeof setup>) =>
    store.getMoonPhases(store.defaultDate).map(({ moon }) => moon.name)
  /** The calendars whose moons are hidden, as the browser keeps them */
  const storedHiddenMoons = async () => {
    await nextTick()
    const value = document.cookie.match(/(?:^|; )tttools_hidden_moons=([^;]*)/)?.[1]
    return value ? JSON.parse(decodeURIComponent(value)) : null
  }
  /** Writes the cookie as an earlier visit would have, before the store reads it */
  const storeHiddenMoons = (value: string) => {
    document.cookie = `tttools_hidden_moons=${encodeURIComponent(value)}; path=/`
  }

  beforeEach(() => {
    document.cookie = "tttools_hidden_moons=; path=/; max-age=0"
  })

  describe("hidden moons", () => {
    it("hides the moons of the calendar shown, and shows them again", () => {
      const store = setup(withMoons())

      store.setHideMoons(true)
      expect(store.hideMoons).toBe(true)
      expect(store.hasMoons).toBe(false)
      expect(moonNames(store)).toEqual([])
      // The calendar's moons themselves stay
      expect(store.moons).toHaveLength(2)

      store.setHideMoons(false)
      expect(store.hasMoons).toBe(true)
      expect(moonNames(store)).toEqual(["Semetos", "Nox"])
    })

    it("remembers each calendar on its own, in a cookie the server reads too", async () => {
      const store = setup(withMoons())
      store.setHideMoons(true)
      store.setActiveCalendar(withMoons({ id: 43 }))
      expect(store.hideMoons).toBe(false)
      expect(await storedHiddenMoons()).toEqual([42])

      // A later visit
      setActivePinia(createPinia())
      expect(setup(withMoons()).hideMoons).toBe(true)
    })

    it("keeps the hundred calendars hidden last", async () => {
      storeHiddenMoons(JSON.stringify(Array.from({ length: 100 }, (_, index) => index + 1)))
      const store = setup(withMoons({ id: 500 }))

      store.setHideMoons(true)

      const stored = await storedHiddenMoons()
      expect(stored).toHaveLength(100)
      expect([stored[0], stored.at(-1)]).toEqual([2, 500])
    })

    it("ignores a broken cookie", async () => {
      storeHiddenMoons('"broken"')
      const store = setup(withMoons())
      expect(store.hideMoons).toBe(false)

      store.setHideMoons(true)
      expect(await storedHiddenMoons()).toEqual([42])
    })
  })

  describe("guest preview", () => {
    it("leaves out private events, private categories and private moons", () => {
      user.value = claims(GM_ID)
      const store = setup(
        withMoons({
          categories: [...calendar().categories, { id: 9, name: "Notes", hidden: true }],
          events: [
            ...events(),
            {
              id: 9,
              title: "In a private category",
              startDate: { day: 10, month: 1, year: 5 },
              category: { id: 9, name: "Notes", hidden: true }
            }
          ]
        })
      )
      expect(store.allEvents).toHaveLength(6)

      store.setGuestPreview(true)

      // Ancient times is hidden itself
      expect(store.allEvents.map(({ title }) => title)).not.toContain("Ancient times")
      expect(store.allEvents.map(({ title }) => title)).not.toContain("In a private category")
      expect(store.allEvents).toHaveLength(4)
      expect(store.keptEvents.map(({ title }) => title)).toEqual(
        expect.arrayContaining(["Ancient times", "In a private category"])
      )
      expect(store.keptEvents).toHaveLength(6)
      expect(store.shownCategories.map(({ name }) => name)).not.toContain("Notes")
      expect(store.categories).toHaveLength(4)
      expect(moonNames(store)).toEqual(["Semetos"])

      store.setGuestPreview(false)
      expect(store.allEvents).toHaveLength(6)
      expect(store.shownCategories).toHaveLength(4)
      expect(moonNames(store)).toEqual(["Semetos", "Nox"])
    })

    it("leaves out secret categories, and names none that is secret on all its events", () => {
      user.value = claims(GM_ID)
      const [death, feast, trade] = calendar().categories as [Category, Category, Category]
      const startDate = { day: 10, month: 1, year: 5 }
      const store = setup(
        calendar({
          events: [
            {
              id: 1,
              title: "Wedding",
              startDate,
              category: feast,
              secondaryCategories: [
                { ...death, secret: true },
                { ...trade, secret: true }
              ]
            },
            { id: 2, title: "Market", startDate, category: trade, secondaryCategories: [] },
            {
              id: 3,
              title: "Oath",
              startDate,
              category: null,
              secondaryCategories: [{ ...death, hidden: true, secret: true }]
            }
          ]
        })
      )
      const named = () =>
        store.allEvents.map((event) => [
          event.title,
          ...eventCategories(event).map(({ name }) => name)
        ])
      expect(named()).toEqual([
        ["Wedding", "fête", "mort", "commerce"],
        ["Market", "commerce"],
        ["Oath", "mort"]
      ])
      expect(store.shownCategories).toHaveLength(3)

      store.setGuestPreview(true)
      expect(named()).toEqual([["Wedding", "fête"], ["Market", "commerce"], ["Oath"]])
      expect(JSON.stringify(store.allEvents.map(eventCategories))).not.toContain("secret")
      expect(store.shownCategories.map(({ name }) => name)).toEqual(["fête", "commerce"])

      const wedding = store.currentEvents.find(({ id }) => id === 1)!
      expect(eventCategories(wedding)).toHaveLength(1)
      expect(structuredClone(toRaw(seriesOf(wedding))).secondaryCategories).toHaveLength(2)
      expect(eventCategories(seriesOf(store.nearestOccurrence(store.allEvents[0]!)))).toHaveLength(
        3
      )
    })

    it("lasts while the calendar is shown, reloads included", () => {
      const store = setup(withMoons())
      store.setGuestPreview(true)

      store.setActiveCalendar(withMoons({ name: "Renamed" }))
      expect(store.isGuestPreview).toBe(true)

      store.setActiveCalendar(withMoons({ id: 43 }))
      expect(store.isGuestPreview).toBe(false)
    })
  })
})

describe("titles", () => {
  it("formats dates with the calendar's month names", () => {
    const store = setup()

    expect(store.getFormattedDateTitle({ day: 3, month: 2, year: 7 }, true)).toBe("3 Tertio 7")
    expect(store.getFormattedDateTitle({ day: 3, month: 2, year: 7 })).toBe("Tertio 7")
    expect(store.getMonthName(9)).toBe("")
  })

  it("starts full dates with their weekday when the calendar has weeks", () => {
    // Year 0 starts on Jeu: 3 Tertio 7 is day 7 × 89 + 58 + 2 = 683, (3 + 683) % 7 = 0
    const store = setup(
      calendar({ weekdays: ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"], weekStart: 3 })
    )

    expect(store.getFormattedDateTitle({ day: 3, month: 2, year: 7 }, true)).toBe("Lun 3 Tertio 7")
    expect(store.getFormattedDateTitle({ day: 4, month: 2, year: 7 }, true)).toBe("Mar 4 Tertio 7")
    // Month titles have no day, hence no weekday
    expect(store.getFormattedDateTitle({ day: 3, month: 2, year: 7 })).toBe("Tertio 7")
  })

  it("titles the current view, in the user's language", async () => {
    const store = setup()
    const i18n = useNuxtApp().$i18n
    const titles = () =>
      (["month", "year"] as const).map((view) => {
        store.setViewType(view)
        return store.currentDate.currentDateTitle
      })

    expect(titles()).toEqual(["Secundo 5", "Year 5"])

    await i18n.setLocale("fr")
    try {
      expect(titles()).toEqual(["Secundo 5", "Année 5"])
    } finally {
      await i18n.setLocale("en")
    }
  })

  it("describes dates relative to each other, translated", () => {
    const store = setup()
    const today = store.defaultDate

    expect(store.getRelativeString(today, { day: 11, month: 1, year: 5 })).toBe("Tomorrow")
    expect(store.getRelativeString(today, today)).toBe("Today")
    expect(store.getRelativeString(today, { day: 10, month: 1, year: 7 })).toMatch(/2 year/)
  })

  it("describes how long an event lasts, both ends included, with plurals", () => {
    const store = setup()
    const duration = (start: [number, number, number], end: [number, number, number]) =>
      store.getDurationString(
        { day: start[0], month: start[1], year: start[2] },
        { day: end[0], month: end[1], year: end[2] }
      )

    expect(duration([3, 0, 5], [3, 0, 5])).toBe("1 day")
    expect(duration([3, 0, 5], [4, 0, 5])).toBe("2 days")
    expect(duration([1, 0, 5], [30, 0, 5])).toBe("1 month")
    expect(duration([1, 0, 5], [31, 2, 5])).toBe("1 year")
    expect(duration([1, 0, 5], [28, 1, 7])).toBe("2 years and 2 months")
  })
})

describe("events", () => {
  it("sorts events chronologically", () => {
    const store = setup()

    expect(store.allEvents.map((e) => e.title)).toEqual([
      "Ancient times",
      "Founding",
      "Long war",
      "Harvest",
      "Far future"
    ])
  })

  it("shows the events of the current month, including multi-month ones ending in it", async () => {
    const store = setup()
    await nextTick()

    expect(store.currentEvents.map((e) => e.title)).toEqual(["Long war", "Harvest"])
  })

  it("shows the events starting in the current year in the year view", async () => {
    const store = setup()

    store.setViewType("year")
    store.incrementViewMonth()
    await nextTick()

    expect(store.currentEvents.map((e) => e.title)).toEqual(["Founding", "Long war", "Harvest"])
  })

  it("finds the next and previous events outside the month viewed, passing over those in it", () => {
    // Secundo 5: Long war (from 20 Primo) and Harvest are in view
    const store = setup()

    expect(store.findEventOutsideView("next")).toMatchObject({
      event: { title: "Far future" },
      targetDate: { day: 3, month: 2, year: 7 }
    })
    expect(store.findEventOutsideView("prev")).toMatchObject({
      event: { title: "Founding" },
      targetDate: { day: 1, month: 0, year: 5 }
    })
  })

  it("finds the events outside the year viewed, leaving private ones out of the guest preview", async () => {
    const store = setup()
    store.setViewType("year")
    await nextTick()

    expect(store.findEventOutsideView("prev")).toMatchObject({
      event: { title: "Ancient times" },
      targetDate: { day: 1, month: 0, year: -3 }
    })
    store.setGuestPreview(true)
    expect(store.findEventOutsideView("prev")).toBeNull()
  })

  it("finds the last event before the month viewed, and none past the last event", async () => {
    const store = setup()

    // From Tertio 5: Harvest (10 Secundo), after Long war ended (5 Secundo)
    store.jumpToDate({ day: 1, month: 2, year: 5 })
    await nextTick()
    expect(store.findEventOutsideView("prev")).toMatchObject({
      event: { title: "Harvest" },
      targetDate: { day: 10, month: 1, year: 5 }
    })

    store.jumpToDate({ day: 3, month: 2, year: 7 })
    await nextTick()
    expect(store.findEventOutsideView("next")).toBeNull()
  })

  it("follows an event whose dates or repeat change in place", () => {
    const store = setup(
      calendar({
        events: [{ id: 50, title: "Fair", startDate: { day: 3, month: 1, year: 5 } }]
      })
    )
    const days = () => store.currentEvents.map((event) => event.startDate.day)
    const fair = store.baseEvents[0]!
    expect(days()).toEqual([3])

    fair.startDate.month = 0
    expect(days()).toEqual([])

    fair.repeat = { unit: "month", every: 1 }
    expect(days()).toEqual([3])

    fair.repeat.until = { day: 4, month: 0, year: 5 }
    expect(days()).toEqual([])

    fair.repeat.until.month = 1
    expect(days()).toEqual([3])
  })

  it("updates the categories of loaded events when a category changes", async () => {
    const store = setup()

    store.categories = store.categories.map((c) => (c.id === 2 ? { ...c, name: "festival" } : c))
    await nextTick()

    expect(store.baseEvents.find((e) => e.id === 3)?.category?.name).toBe("festival")
  })

  it("updates every category of an event, each one staying secret or not", async () => {
    const [death, feast, trade] = calendar().categories as [Category, Category, Category]
    const store = setup(
      calendar({
        events: [
          {
            id: 1,
            title: "Wedding",
            startDate: { day: 10, month: 1, year: 5 },
            category: feast,
            secondaryCategories: [{ ...death, secret: true }, trade]
          }
        ]
      })
    )

    store.categories = store.categories.map((c) => ({ ...c, name: `${c.name} 2` }))
    await nextTick()

    const event = structuredClone(toRaw(store.baseEvents[0]!))
    expect(event.category).toEqual({ ...feast, name: "fête 2" })
    expect(event.secondaryCategories).toEqual([
      { ...death, name: "mort 2", secret: true },
      { ...trade, name: "commerce 2" }
    ])
  })
})

describe("characters' dates", () => {
  const day = (day: number, month: number, year: number): RPGDate => ({ day, month, year })
  const characters = () => [
    character(1, "Ilse", { birth: day(12, 1, 2), death: day(20, 1, 6) }),
    character(2, "Private", { birth: day(14, 1, 5), hidden: true }),
    character(3, "Unborn", { birth: day(16, 1, 4), hiddenBirth: true }),
    character(4, "Doomed", { birth: day(3, 1, 0), death: day(18, 1, 4), hiddenDeath: true })
  ]
  const shown = (store: ReturnType<typeof setup>) =>
    store.currentCharacterDates.map(({ character, date }) =>
      [character.name, date.kind, date.age].filter((part) => part !== undefined).join(" ")
    )

  it("are those of the view, and follow it", () => {
    const store = setup(calendar({ characters: characters() }))
    expect(shown(store)).toEqual(["Ilse birthday 3", "Private birth", "Unborn birthday 1"])

    store.jumpToDate(day(1, 1, 6))
    expect(shown(store)).toEqual([
      "Ilse birthday 4",
      "Ilse death",
      "Private birthday 1",
      "Unborn birthday 2"
    ])
    store.incrementViewMonth()
    expect(shown(store)).toEqual([])
  })

  it("are those of visitors in the guest preview, a hidden death not showing", () => {
    user.value = claims(GM_ID)
    const store = setup(calendar({ characters: characters() }))
    store.setGuestPreview(true)

    expect(shown(store)).toEqual(["Ilse birthday 3", "Doomed birthday 5"])
    expect(store.currentCharacterDates.at(-1)!.character).not.toHaveProperty("hiddenDeath")
  })

  it("follow the characters loaded again, and go with a calendar loaded without them", () => {
    const store = setup(calendar({ characters: characters() }))
    store.setActiveCalendar(calendar({ characters: characters().slice(1, 2) }))
    expect(shown(store)).toEqual(["Private birth"])
    store.setActiveCalendar(calendar())
    expect(shown(store)).toEqual([])
  })

  describe("the viewer's choice", () => {
    const cookie = async () => {
      await nextTick()
      const value = document.cookie.match(/(?:^|; )tttools_character_dates=([^;]*)/)?.[1]
      return value ? JSON.parse(decodeURIComponent(value)) : null
    }
    const storeCookie = (value: unknown) => {
      document.cookie = `tttools_character_dates=${encodeURIComponent(JSON.stringify(value))}; path=/`
    }
    const clearCookie = () => {
      document.cookie = "tttools_character_dates=; path=/; max-age=0"
    }
    beforeEach(clearCookie)
    afterEach(clearCookie)

    it("shows them all, births and deaths only, or none", () => {
      const store = setup(calendar({ characters: characters() }))
      expect(store.characterDatesChoice).toBe("all")

      store.setCharacterDatesChoice("lifespan")
      expect(shown(store)).toEqual(["Private birth"])
      store.setCharacterDatesChoice("none")
      expect(shown(store)).toEqual([])
      expect(store.hasCharacterDates).toBe(true)
      store.setCharacterDatesChoice("all")
      expect(shown(store)).toHaveLength(3)
    })

    it("is kept for each calendar, in a cookie the server reads too", async () => {
      const store = setup(calendar({ characters: characters() }))
      store.setCharacterDatesChoice("none")
      store.setActiveCalendar(calendar({ id: 43, characters: characters() }))
      expect(store.characterDatesChoice).toBe("all")
      store.setCharacterDatesChoice("lifespan")
      expect(await cookie()).toEqual([
        [42, "none"],
        [43, "lifespan"]
      ])

      setActivePinia(createPinia())
      const later = setup(calendar({ characters: characters() }))
      expect(shown(later)).toEqual([])
      later.setCharacterDatesChoice("all")
      expect(await cookie()).toEqual([[43, "lifespan"]])
    })

    it("is kept for the fifty calendars changed last", async () => {
      storeCookie(Array.from({ length: 50 }, (_, index) => [index + 1, "none"]))
      setup(calendar({ id: 500 })).setCharacterDatesChoice("lifespan")

      const stored = await cookie()
      expect(stored).toHaveLength(50)
      expect([stored[0], stored.at(-1)]).toEqual([
        [2, "none"],
        [500, "lifespan"]
      ])
    })

    it("is everything when the cookie is broken", async () => {
      for (const broken of ["broken", { 42: "none" }, [42, null, [42, "some"]]]) {
        storeCookie(broken)
        setActivePinia(createPinia())
        const store = setup(calendar({ characters: characters() }))
        expect(store.characterDatesChoice).toBe("all")
        store.setCharacterDatesChoice("none")
        expect(await cookie()).toEqual([[42, "none"]])
      }
    })
  })

  it("are worth an option only when the calendar can place one", () => {
    const yearOnly = character(5, "Old", { birth: day(1, -1, 3) })
    expect(setup(calendar({ characters: [yearOnly] })).hasCharacterDates).toBe(false)
    expect(setup(calendar({ characters: characters() })).hasCharacterDates).toBe(true)
    expect(setup(calendar()).hasCharacterDates).toBe(false)
  })

  it("mark births and deaths in the year view, not birthdays", () => {
    const store = setup(calendar({ characters: characters() }))
    store.setViewType("year")
    expect(store.hasBirthOrDeathOn(day(14, 1, 5))).toBe(true)
    expect(store.hasBirthOrDeathOn(day(12, 1, 5))).toBe(false)

    store.setCharacterDatesChoice("lifespan")
    expect(store.hasBirthOrDeathOn(day(14, 1, 5))).toBe(true)
    store.setCharacterDatesChoice("none")
    expect(store.hasBirthOrDeathOn(day(14, 1, 5))).toBe(false)
    store.setCharacterDatesChoice("all")
  })

  it("are stops between events, whichever is closer, unless none is shown", () => {
    const store = setup(calendar({ characters: characters() }))
    expect(store.findDateOutsideView("next")).toEqual(day(20, 1, 6))
    expect(store.findDateOutsideView("prev")).toEqual(day(1, 0, 5))

    store.jumpToDate(day(1, 1, 6))
    expect(store.findDateOutsideView("next")).toEqual(day(3, 2, 7))
    expect(store.findDateOutsideView("prev")).toEqual(day(14, 1, 5))

    store.jumpToDate(day(1, 1, 5))
    store.setCharacterDatesChoice("none")
    expect(store.findDateOutsideView("next")).toEqual(day(3, 2, 7))
    store.setCharacterDatesChoice("all")
  })

  it("are no stops in the guest preview when visitors cannot see them", () => {
    user.value = claims(GM_ID)
    const store = setup(calendar({ characters: characters() }))
    store.jumpToDate(day(1, 0, 5))
    const before = () => store.findDateOutsideView("prev")
    expect(before()).toEqual(day(18, 1, 4))
    store.setGuestPreview(true)
    expect(before()).not.toEqual(day(18, 1, 4))
    expect(before()).not.toEqual(day(16, 1, 4))
  })

  it("stay out of the calendar's events", () => {
    const store = setup(calendar({ characters: characters() }))
    expect(store.allEvents).toHaveLength(5)
    expect(store.orphanedEvents).toEqual([])
    expect(store.currentEvents.map(({ title }) => title)).toEqual(["Long war", "Harvest"])
  })
})

describe("characters' ages", () => {
  const day = (day: number, month: number, year: number): RPGDate => ({ day, month, year })
  const characters = () => [
    character(1, "Zora", { birth: day(12, 1, 2) }),
    character(2, "élan", { birth: day(14, 1, 5), hidden: true }),
    character(3, "Fen", { birth: day(16, 1, 4), hiddenBirth: true }),
    character(4, "Doomed", { birth: day(3, 1, 0), death: day(18, 1, 4), hiddenDeath: true }),
    character(5, "Ageless", { birth: null, death: day(18, 1, 4) }),
    character(6, "Banned", { birth: day(1, -1, 1), moderation: { hiddenAt: "2026-12-27" } })
  ]
  const data = (changes: Partial<Calendar> = {}) =>
    calendar({ characters: characters(), ...changes })
  const names = (store: ReturnType<typeof setup>) => store.listedCharacters.map(({ name }) => name)
  const PINS = "tttools_pinned_characters"
  const HIDDEN_AGES = "tttools_hidden_event_ages"
  const stored = async (key: string) => {
    await nextTick()
    return JSON.parse(localStorage.getItem(key) ?? "null")
  }

  beforeEach(() => localStorage.clear())
  afterEach(() => localStorage.clear())

  it("list the characters by name, pinned ones first", () => {
    const store = setup(data())
    expect(names(store)).toEqual(["Ageless", "Banned", "Doomed", "élan", "Fen", "Zora"])

    store.toggleCharacterPin(1)
    store.toggleCharacterPin(3)
    expect(names(store)).toEqual(["Fen", "Zora", "Ageless", "Banned", "Doomed", "élan"])
    expect(store.pinnedCharacters.map(({ name }) => name)).toEqual(["Fen", "Zora"])

    store.toggleCharacterPin(3)
    expect(store.isCharacterPinned(3)).toBe(false)
    expect(names(store)[0]).toBe("Zora")
  })

  it("keep a character without a known birth in its place, even pinned before", () => {
    localStorage.setItem(PINS, JSON.stringify({ 42: [5] }))
    const store = setup(
      data({ characters: [...characters(), character(7, "Nobody", { birth: null, death: null })] })
    )
    expect(names(store)).toEqual(["Ageless", "Banned", "Doomed", "élan", "Fen", "Nobody", "Zora"])
    expect(store.pinnedCharacters).toEqual([])
  })

  it("do not depend on the characters' dates shown", () => {
    const store = setup(data())
    store.setCharacterDatesChoice("none")
    expect(names(store)).toHaveLength(6)
    store.setCharacterDatesChoice("all")
  })

  it("are those of visitors in the guest preview, which keeps the GM's pins", () => {
    user.value = claims(GM_ID)
    const store = setup(data())
    for (const id of [2, 3, 4]) store.toggleCharacterPin(id)
    const doomed = () => store.pinnedCharacters.find(({ id }) => id === 4)!
    expect(store.getCharacterAge(doomed(), day(1, 1, 9))).toEqual({ state: "dead", years: [4] })

    store.setGuestPreview(true)
    expect(names(store)).toEqual(["Doomed", "Ageless", "Fen", "Zora"])
    expect(store.getCharacterAge(doomed(), day(1, 1, 9))).toEqual({ state: "alive", years: [8] })

    store.toggleCharacterPin(4)
    store.setGuestPreview(false)
    expect(store.pinnedCharacters.map(({ id }) => id)).toEqual([2, 3])
  })

  it("exist only when a birth is known to the viewer", () => {
    expect(setup(data()).hasCharacterAges).toBe(true)
    expect(setup(data({ characters: characters().slice(4, 5) })).hasCharacterAges).toBe(false)
    expect(setup(calendar()).hasCharacterAges).toBe(false)

    user.value = claims(GM_ID)
    const store = setup(data({ characters: characters().slice(1, 3) }))
    expect(store.hasCharacterAges).toBe(true)
    store.setGuestPreview(true)
    expect(store.hasCharacterAges).toBe(false)
  })

  it("change during an event when a birthday falls in it", () => {
    const store = setup(data())
    const zora = store.characters[0]!
    const during = (from: number, to?: number) =>
      store.getCharacterAgesDuring(zora, {
        startDate: day(from, 1, 5),
        endDate: to ? day(to, 1, 5) : undefined
      })
    expect(during(10, 13)).toEqual([
      { state: "alive", years: [2] },
      { state: "alive", years: [3] }
    ])
    expect(during(12, 20)).toEqual([{ state: "alive", years: [3] }])
    expect(during(11)).toEqual([{ state: "alive", years: [2] }])
  })

  it("keep the pins of each calendar on this browser", async () => {
    const store = setup(data())
    store.toggleCharacterPin(1)
    store.setActiveCalendar(data({ id: 43 }))
    expect(store.pinnedCharacters).toEqual([])
    store.toggleCharacterPin(4)
    expect(await stored(PINS)).toEqual({ 42: [1], 43: [4] })

    setActivePinia(createPinia())
    const later = setup(data())
    expect(later.pinnedCharacters.map(({ id }) => id)).toEqual([1])
    later.toggleCharacterPin(1)
    expect(await stored(PINS)).toEqual({ 43: [4] })
  })

  it("keep the pin of a character that is not there", async () => {
    localStorage.setItem(PINS, JSON.stringify({ 42: [99] }))
    const store = setup(data())
    expect(store.pinnedCharacters).toEqual([])
    store.toggleCharacterPin(1)
    expect(await stored(PINS)).toEqual({ 42: [99, 1] })
  })

  it("show in events unless turned off for the calendar", async () => {
    const store = setup(data())
    expect(store.showEventAges).toBe(true)
    store.setShowEventAges(false)
    store.setShowEventAges(false)
    expect(store.showEventAges).toBe(false)
    expect(await stored(HIDDEN_AGES)).toEqual([42])

    store.setActiveCalendar(data({ id: 43 }))
    expect(store.showEventAges).toBe(true)

    setActivePinia(createPinia())
    const later = setup(data())
    expect(later.showEventAges).toBe(false)
    later.setShowEventAges(true)
    expect(await stored(HIDDEN_AGES)).toEqual([])
  })

  it("start afresh when what is stored is broken", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {})
    for (const broken of ["{", "null", "3", '"some"', "[1]", '{"42":1}']) {
      localStorage.setItem(PINS, broken)
      localStorage.setItem(HIDDEN_AGES, broken === "[1]" ? "{}" : broken)
      setActivePinia(createPinia())
      const store = setup(data())
      expect(store.pinnedCharacters, broken).toEqual([])
      expect(store.showEventAges, broken).toBe(true)
      store.toggleCharacterPin(1)
      store.setShowEventAges(false)
      expect(await stored(PINS), broken).toEqual({ 42: [1] })
      expect(await stored(HIDDEN_AGES), broken).toEqual([42])
    }
    logged.mockRestore()
  })
})

describe("events spanning several days", () => {
  // 25 Primo 5 → 2 Tertio 5: covers the whole of Secundo
  const winter: CalendarEvent = {
    id: 20,
    title: "Long winter",
    startDate: { day: 25, month: 0, year: 5 },
    endDate: { day: 2, month: 2, year: 5 }
  }
  // 20 Tertio 4 → 3 Primo 5: crosses the year boundary
  const newYear: CalendarEvent = {
    id: 21,
    title: "New year festival",
    startDate: { day: 20, month: 2, year: 4 },
    endDate: { day: 3, month: 0, year: 5 }
  }
  const withSpans = () => calendar({ events: [...calendar().events, winter, newYear] })

  it("shows an event in a month it covers without starting or ending in it", async () => {
    const store = setup(withSpans())
    await nextTick()

    expect(store.currentEvents.map((e) => e.title)).toContain("Long winter")
  })

  it("shows an event crossing the year boundary in both years", async () => {
    const store = setup(withSpans())
    store.setViewType("year")
    await nextTick()
    expect(store.currentEvents.map((e) => e.title)).toContain("New year festival")

    store.decrementViewYear()
    await nextTick()
    expect(store.currentEvents.map((e) => e.title)).toContain("New year festival")
  })

  it("tells which days an event is happening on", () => {
    const store = setup(withSpans())

    expect(store.isDateDuringEvent(winter, { day: 25, month: 0, year: 5 })).toBe(true)
    expect(store.isDateDuringEvent(winter, { day: 14, month: 1, year: 5 })).toBe(true)
    expect(store.isDateDuringEvent(winter, { day: 2, month: 2, year: 5 })).toBe(true)
    expect(store.isDateDuringEvent(winter, { day: 3, month: 2, year: 5 })).toBe(false)
    expect(store.isDateDuringEvent(newYear, { day: 1, month: 0, year: 5 })).toBe(true)
  })
})

describe("repeated events", () => {
  // From 3 Primo 5, every month
  const market: CalendarEvent = {
    id: 30,
    title: "Market",
    startDate: { day: 3, month: 0, year: 5 },
    repeat: { unit: "month", every: 1 }
  }
  // 27 Primo 5 → 3 Secundo 5, every month
  const fair: CalendarEvent = {
    id: 31,
    title: "Fair",
    startDate: { day: 27, month: 0, year: 5 },
    endDate: { day: 3, month: 1, year: 5 },
    repeat: { unit: "month", every: 1 }
  }
  const withRepeats = () => calendar({ events: [...calendar().events, market, fair] })
  const occurrencesOf = (store: ReturnType<typeof setup>, title: string) =>
    store.currentEvents
      .filter((e) => e.title === title)
      .map((e) => ({ occurrence: e.occurrence, startDate: e.startDate, endDate: e.endDate }))

  it("draws a limited number of occurrences in a month, the oldest events first", () => {
    const daily = Array.from({ length: 200 }, (_, index) => ({
      id: index + 1,
      title: `Event ${index}`,
      startDate: { day: 1, month: 0, year: 1000 - index },
      repeat: { unit: "day", every: 1 } as const
    }))
    const store = setup(
      calendar({
        today: { day: 1, month: 0, year: 2000 },
        months: [{ id: 1, name: "Primo", days: 40, position: 0 }],
        events: daily
      })
    )

    expect(store.currentEvents).toHaveLength(MONTH_OCCURRENCES_MAX)
    const drawn = new Set(store.currentEvents.map(({ id }) => id))
    expect([...drawn].sort((a, b) => a! - b!)).toEqual(
      Array.from({ length: MONTH_OCCURRENCES_MAX / 40 }, (_, index) => 200 - index).reverse()
    )

    store.setViewType("year")
    expect(store.currentEvents).toHaveLength(200 * 40)
  })

  it("shows the occurrence falling in the month, with its own dates", async () => {
    const store = setup(withRepeats())
    await nextTick()

    expect(occurrencesOf(store, "Market")).toEqual([
      { occurrence: 1, startDate: { day: 3, month: 1, year: 5 }, endDate: undefined }
    ])
  })

  it("keeps the saved event behind each occurrence", async () => {
    const store = setup(withRepeats())
    await nextTick()

    const occurrence = store.currentEvents.find((e) => e.title === "Market")!
    expect(occurrence.series).toMatchObject({ id: 30, startDate: market.startDate })
    expect(seriesOf(occurrence).startDate).toEqual(market.startDate)
  })

  it("shows a multi-day occurrence started the month before, and the next one", async () => {
    const store = setup(withRepeats())
    await nextTick()

    expect(occurrencesOf(store, "Fair")).toEqual([
      {
        occurrence: 0,
        startDate: { day: 27, month: 0, year: 5 },
        endDate: { day: 3, month: 1, year: 5 }
      },
      {
        occurrence: 1,
        startDate: { day: 27, month: 1, year: 5 },
        endDate: { day: 5, month: 2, year: 5 }
      }
    ])
    expect(
      store.currentEvents.filter(
        (e) => e.title === "Fair" && store.isDateDuringEvent(e, { day: 2, month: 2, year: 5 })
      )
    ).toHaveLength(1)
  })

  it("shows every occurrence in the year view", async () => {
    const store = setup(withRepeats())
    store.setViewType("year")
    await nextTick()

    expect(occurrencesOf(store, "Market").map((o) => o.occurrence)).toEqual([0, 1, 2])
  })

  it("marks the days with an event, occurrences included, for the year view", async () => {
    const store = setup(withRepeats())
    store.setViewType("year")
    await nextTick()

    expect(store.hasEventOn({ day: 3, month: 2, year: 5 })).toBe(true) // Market
    expect(store.hasEventOn({ day: 4, month: 2, year: 5 })).toBe(true) // Fair, 27 Secundo → 5 Tertio
    expect(store.hasEventOn({ day: 6, month: 2, year: 5 })).toBe(false)
    expect(store.hasEventOn({ day: 1, month: 1, year: 5 })).toBe(true) // Long war
  })

  it("does not show occurrences before the event starts", async () => {
    const store = setup(withRepeats())
    store.setViewType("year")
    store.decrementViewYear()
    await nextTick()

    expect(occurrencesOf(store, "Market")).toEqual([])
  })

  it("picks the occurrence to show in search: the next from today, else the last", () => {
    const store = setup(withRepeats())
    const nearest = (event: CalendarEvent) => {
      const { occurrence, startDate } = store.nearestOccurrence(event)
      return { occurrence, startDate }
    }

    // Today is 10 Secundo 5
    expect(nearest(market)).toEqual({ occurrence: 2, startDate: { day: 3, month: 2, year: 5 } })
    expect(nearest({ ...market, repeat: { unit: "month", every: 1, count: 2 } })).toEqual({
      occurrence: 1,
      startDate: { day: 3, month: 1, year: 5 }
    })
    // Not repeating, in the past: itself
    expect(nearest(store.allEvents.find((e) => e.title === "Founding")!)).toEqual({
      occurrence: 0,
      startDate: { day: 1, month: 0, year: 5 }
    })
  })

  it("finds the next and previous occurrences outside the month viewed", () => {
    // Secundo 5: Market on 3 Secundo and Fair from 27 Secundo are in view, so is Fair until 3
    // Secundo (from 27 Primo), the first of its series
    const store = setup(withRepeats())

    expect(store.findEventOutsideView("next")).toMatchObject({
      event: { title: "Market", occurrence: 2 },
      targetDate: { day: 3, month: 2, year: 5 }
    })
    expect(store.findEventOutsideView("prev")).toMatchObject({
      event: { title: "Market", occurrence: 0 },
      targetDate: { day: 3, month: 0, year: 5 }
    })
  })
})

describe("event details", () => {
  const anchor = () => document.createElement("button")
  /** The store, once loading the calendar has moved the view to its today */
  async function loaded() {
    const store = setup()
    await nextTick()
    return store
  }

  it("close when the view moves to another month or year", async () => {
    const store = await loaded()
    const event = store.baseEvents[0]!

    store.openDetails({ kind: "event", event }, anchor())
    store.incrementViewMonth()
    await nextTick()
    expect(store.isDetailsOpen).toBe(false)
    // The event stays, for the popover's exit animation
    expect(store.details).toMatchObject({ kind: "event", event })

    store.openDetails({ kind: "event", event }, anchor())
    store.decrementViewYear()
    await nextTick()
    expect(store.isDetailsOpen).toBe(false)
  })

  it("close when the view type changes", async () => {
    const store = await loaded()

    store.openDetails({ kind: "event", event: store.baseEvents[0]! }, anchor())
    store.setViewType("year")
    await nextTick()
    expect(store.isDetailsOpen).toBe(false)
  })

  it("show one thing at a time, an event or a character's date", async () => {
    const store = await loaded()
    const [event, date] = [store.baseEvents[0]!, { ...store.defaultDate }]
    const [eventButton, characterButton] = [anchor(), anchor()]
    const shown = character(7, "Zora", { birth: date })

    store.toggleDetails({ kind: "event", event }, eventButton)
    expect(store.isShowingDetailsOf(eventButton)).toBe(true)

    const birth = { kind: "birth" as const, date }
    store.toggleDetails({ kind: "character", character: shown, date: birth }, characterButton)
    expect(store.details).toEqual({
      kind: "character",
      character: shown,
      date: birth,
      anchor: characterButton
    })
    expect(store.isShowingDetailsOf(eventButton)).toBe(false)
    expect(store.isShowingDetailsOf(null)).toBe(false)

    store.toggleDetails({ kind: "character", character: shown, date: birth }, characterButton)
    expect(store.isDetailsOpen).toBe(false)
  })

  it("stay open while the view stays on the same page", async () => {
    const store = await loaded()

    store.openDetails({ kind: "event", event: store.baseEvents[0]! }, anchor())
    store.selectDate({ day: 3, month: 1, year: 5 })
    await nextTick()
    expect(store.isDetailsOpen).toBe(true)
  })
})

describe("event requests", () => {
  const created: CalendarEvent = { id: 99, title: "New", startDate: { day: 1, month: 2, year: 5 } }

  it("creates an event from the skeleton", async () => {
    const received: unknown[] = []
    registerEndpoint("/api/calendars/events/create", {
      method: "POST",
      handler: async (event) => {
        received.push(await readBody(event))
        return created
      }
    })
    const store = setup()
    store.eventSkeleton = { title: "New", startDate: { day: 1, month: 2, year: 5 } }

    const request = store.submitSkeleton()
    expect(store.isCreatingEvent).toBe(true)
    await request

    expect(received[0]).toMatchObject({ calendarId: 42, event: { title: "New" } })
    expect(store.baseEvents.map((e) => e.id)).toContain(99)
    expect(store.isCreatingEvent).toBe(false)
  })

  it("replaces the event after an update", async () => {
    registerEndpoint("/api/calendars/events/3", {
      method: "PATCH",
      handler: () => ({ id: 3, title: "Harvest feast", startDate: { day: 10, month: 1, year: 5 } })
    })
    const store = setup()
    store.eventSkeleton = { ...store.baseEvents.find((e) => e.id === 3)!, title: "Harvest feast" }

    await store.updateEventFromSkeleton()

    expect(store.baseEvents.find((e) => e.id === 3)?.title).toBe("Harvest feast")
    expect(store.isUpdatingEvent).toBe(false)
  })

  it("sends the categories by id, the main one first, and which are hidden", async () => {
    const received: { event: Record<string, unknown> }[] = []
    registerEndpoint("/api/calendars/events/3", {
      method: "PATCH",
      handler: async (event) => {
        received.push(await readBody(event))
        return created
      }
    })
    const store = setup()
    const [death, feast, trade] = calendar().categories as [Category, Category, Category]
    const harvest = store.baseEvents.find((e) => e.id === 3)!

    store.eventSkeleton = {
      ...harvest,
      category: trade,
      secondaryCategories: [{ ...death, secret: true }, feast]
    }
    await store.updateEventFromSkeleton()
    store.eventSkeleton = { ...harvest, category: null, secondaryCategories: [] }
    await store.updateEventFromSkeleton()

    expect(received[0]!.event).toMatchObject({ categoryIds: [3, 1, 2], secretCategoryIds: [1] })
    expect(received[0]!.event).not.toHaveProperty("category")
    expect(received[0]!.event).not.toHaveProperty("secondaryCategories")
    expect(received[1]!.event).toMatchObject({ categoryIds: [], secretCategoryIds: [] })
  })

  describe("several events at once", () => {
    const received: unknown[] = []
    const answer = (handler: () => unknown) =>
      registerEndpoint("/api/calendars/42/events", {
        method: "PATCH",
        handler: async (event) => {
          received.push(await readBody(event))
          return handler()
        }
      })
    const find = (store: ReturnType<typeof setup>, id: number) =>
      store.baseEvents.find((event) => event.id === id)

    beforeEach(() => {
      received.length = 0
      answer(() => ({ updated: 2 }))
    })

    it("sends the changes once, and shows them on those events only", async () => {
      const store = setup()
      const [first, second, third] = [1, 2, 3].map((id) => ({ ...find(store, id)! }))

      const request = store.updateEvents([1, 2], { location: "Ford", hidden: true })
      expect(store.isUpdatingEvent).toBe(true)
      await request

      expect(received).toEqual([{ ids: [1, 2], changes: { location: "Ford", hidden: true } }])
      expect(find(store, 1)).toEqual({ ...first, location: "Ford", hidden: true })
      expect(find(store, 2)).toEqual({ ...second, location: "Ford", hidden: true })
      expect(find(store, 3)).toEqual(third)
      expect(store.isUpdatingEvent).toBe(false)
    })

    it("leaves events the dialogs can copy", async () => {
      const store = setup()

      await store.updateEvents([1, 2], { location: "Ford" })

      for (const event of store.keptEvents) {
        expect(() => structuredClone(toRaw(event))).not.toThrow()
      }
    })

    it("removes the place", async () => {
      const store = setup()
      await store.updateEvents([1, 2], { location: "Ford" })
      expect(find(store, 1)?.location).toBe("Ford")

      await store.updateEvents([1, 2], { location: null })

      expect(find(store, 1)?.location).toBeUndefined()
      expect(find(store, 2)?.location).toBeUndefined()
    })

    describe("changing their categories", () => {
      const queries: unknown[] = []
      const answerReload = (handler: () => unknown) =>
        registerEndpoint("/api/calendars/query", (event) => {
          queries.push(getQuery(event))
          return handler()
        })

      beforeEach(() => {
        queries.length = 0
      })

      it("shows the events as the API saved them", async () => {
        const store = setup()
        const [death, feast] = calendar().categories as [Category, Category]
        const saved = calendar().events.map((event) =>
          event.id === 1
            ? { ...event, category: feast, secondaryCategories: [{ ...death, secret: true }] }
            : event
        )
        const savingDuringReload: boolean[] = []
        answerReload(() => {
          savingDuringReload.push(store.isUpdatingEvent)
          return { data: { ...calendar(), events: saved } }
        })

        await store.updateEvents([1], { addCategoryIds: [2], removeCategoryIds: [3] })

        expect(savingDuringReload).toEqual([true])
        expect(queries).toEqual([{ id: "42", full: "true" }])
        expect(find(store, 1)).toMatchObject({
          category: feast,
          secondaryCategories: [{ id: 1, secret: true }]
        })
        expect(store.isUpdatingEvent).toBe(false)
        for (const event of store.keptEvents) {
          expect(() => structuredClone(toRaw(event))).not.toThrow()
        }
      })

      it("keeps the other changes when the events cannot be loaded again", async () => {
        const store = setup()
        answerReload(() => {
          throw createError({ status: 400 })
        })

        await store.updateEvents([1], { addCategoryIds: [2], hidden: true })

        expect(queries).toHaveLength(1)
        expect(find(store, 1)?.hidden).toBe(true)
        expect(store.isUpdatingEvent).toBe(false)
      })

      it("loads nothing again when the categories stay the same", async () => {
        const store = setup()
        await store.updateEvents([1], { hidden: true })
        expect(queries).toEqual([])
      })
    })

    it("moves the events' dates as the API does, and makes them exist again", async () => {
      const store = setup()
      const third = structuredClone(toRaw(find(store, 3)!))
      Object.assign(find(store, 1)!, {
        startDate: { day: 30, month: 0, year: 5 },
        orphaned: true,
        removedMonths: { startDate: "Quarto" }
      })
      const shift = { amount: 1, unit: "months" as const }

      await store.updateEvents([1, 2], { shift })

      expect(received).toEqual([{ ids: [1, 2], changes: { shift } }])
      expect(find(store, 1)).toMatchObject({
        startDate: { day: 28, month: 1, year: 5 },
        endDate: null,
        orphaned: false,
        removedMonths: null
      })
      expect(find(store, 2)).toMatchObject({
        startDate: { day: 20, month: 1, year: 5 },
        endDate: { day: 7, month: 2, year: 5 }
      })
      expect(find(store, 3)).toEqual(third)
      for (const event of store.keptEvents) {
        expect(() => structuredClone(toRaw(event))).not.toThrow()
      }
    })

    it("changes nothing and rejects when the save fails", async () => {
      answer(() => {
        throw createError({ status: 401 })
      })
      const store = setup()
      const before = structuredClone(toRaw(store.baseEvents))

      await expect(store.updateEvents([1, 2], { hidden: true })).rejects.toThrow()

      expect(store.baseEvents).toEqual(before)
      expect(store.isUpdatingEvent).toBe(false)
    })
  })

  describe("deleting several events", () => {
    const answer = (handler: () => unknown) =>
      registerEndpoint("/api/calendars/42/events", { method: "DELETE", handler })
    const ids = (store: ReturnType<typeof setup>) => store.baseEvents.map(({ id }) => id)

    it("removes them together, and no other", async () => {
      answer(() => ({ deleted: 2 }))
      const store = setup()
      const kept = ids(store).filter((id) => id !== 1 && id !== 2)

      const request = store.deleteEvents([1, 2])
      expect(store.isDeletingEvent).toBe(true)
      await request

      expect(ids(store)).toEqual(kept)
      expect(store.isDeletingEvent).toBe(false)
    })

    it("removes nothing and rejects when the deletion fails", async () => {
      answer(() => {
        throw createError({ status: 401 })
      })
      const store = setup()
      const before = ids(store)

      await expect(store.deleteEvents([1, 2])).rejects.toThrow()

      expect(ids(store)).toEqual(before)
      expect(store.isDeletingEvent).toBe(false)
    })
  })

  it("removes the event after a deletion", async () => {
    registerEndpoint("/api/calendars/events/1", { method: "DELETE", handler: () => null })
    const store = setup()
    store.eventSkeleton = store.baseEvents.find((e) => e.id === 1)!

    await store.deleteEventFromSkeleton()

    expect(store.baseEvents.map((e) => e.id)).not.toContain(1)
    expect(store.isDeletingEvent).toBe(false)
  })

  it("keeps the event and rejects when the deletion fails", async () => {
    registerEndpoint("/api/calendars/events/2", {
      method: "DELETE",
      handler: () => {
        throw createError({ status: 500 })
      }
    })
    const store = setup()
    store.eventSkeleton = store.baseEvents.find((e) => e.id === 2)!

    await expect(store.deleteEventFromSkeleton()).rejects.toThrow()

    expect(store.baseEvents.map((e) => e.id)).toContain(2)
    expect(store.isDeletingEvent).toBe(false)
  })

  it("rejects when the creation fails", async () => {
    registerEndpoint("/api/calendars/events/create", {
      method: "POST",
      handler: () => {
        throw createError({ status: 400 })
      }
    })
    const store = setup()
    const count = store.baseEvents.length

    await expect(store.submitSkeleton()).rejects.toThrow()

    expect(store.baseEvents).toHaveLength(count)
    expect(store.isCreatingEvent).toBe(false)
  })

  // registerEndpoint runs in-process and ignores abort signals, so only the store's side is
  // checked here: cancelling aborts the pending request, and does nothing when idle
  it("aborts the pending request when cancelled", async () => {
    registerEndpoint("/api/calendars/events/create", { method: "POST", handler: () => created })
    const abort = vi.spyOn(AbortController.prototype, "abort")
    const store = setup()

    store.cancelLatestRequest()
    expect(abort).not.toHaveBeenCalled()

    const request = store.submitSkeleton()
    store.cancelLatestRequest()
    await request

    expect(abort).toHaveBeenCalledOnce()
    abort.mockRestore()
  })
})

describe("orphaned and broken events", () => {
  // Primo, Secundo, Tertio; the fixture's events all fit
  const lost: CalendarEvent = {
    id: 20,
    title: "Lost",
    startDate: { day: 21, month: -1, year: 5 },
    removedMonths: { startDate: "Quarto" },
    orphaned: true
  }
  const leapless: CalendarEvent = {
    id: 21,
    title: "Leapless",
    startDate: { day: 30, month: 1, year: 4 }
  }
  const backwards: CalendarEvent = {
    id: 22,
    title: "Backwards",
    startDate: { day: 25, month: 1, year: 5 },
    endDate: { day: 3, month: 0, year: 5 }
  }
  const overlapping: CalendarEvent = {
    id: 23,
    title: "Overlapping",
    startDate: { day: 1, month: 0, year: 3 },
    endDate: { day: 5, month: 0, year: 3 },
    repeat: { unit: "day", every: 2 }
  }
  const withLost = () =>
    setup(calendar({ events: [...events(), lost, leapless, backwards, overlapping] }))

  it("lists orphaned events oldest first, a deleted month first in its year", () => {
    const store = withLost()

    expect(store.orphanedEvents.map((e) => e.title)).toEqual(["Leapless", "Lost"])
    expect(
      setup(
        calendar({ events: [{ ...leapless, startDate: { day: 30, month: 1, year: 5 } }, lost] })
      ).orphanedEvents.map((e) => e.title)
    ).toEqual(["Lost", "Leapless"])
  })

  it("lists broken events oldest first, and leaves them on the calendar", () => {
    const store = withLost()

    expect(store.brokenEvents.map((e) => e.title)).toEqual(["Overlapping", "Backwards"])
    expect(store.allEvents.map((e) => e.title)).toEqual(
      expect.arrayContaining(["Overlapping", "Backwards"])
    )
    expect(store.allEvents.map((e) => e.title)).not.toContain("Lost")
    expect(store.keptEvents).toEqual(store.allEvents)
    expect(setup().brokenEvents).toEqual([])
  })

  it("writes dates without a weekday, naming a deleted month", () => {
    const store = setup(calendar({ weekdays: ["Lun", "Mar", "Mer"] }))

    expect(store.getFormattedDateTitle({ day: 21, month: 1, year: 5 }, true)).toMatch(/^\S+ 21/)
    expect(store.formatBareDate({ day: 21, month: 1, year: 5 })).toBe("21 Secundo 5")
    expect(store.formatBareDate({ day: 21, month: -1, year: 5 }, "Quarto")).toBe("21 Quarto 5")
    expect(store.formatBareDate({ day: 21, month: -1, year: 5 })).toBe("21 ? 5")
  })

  it("writes the year in its era", () => {
    const moons: Era = {
      name: "Âge des Lunes",
      acronym: "AL",
      start: { day: 1, month: 0, year: 3 },
      resetYears: true,
      endsYear: false
    }
    const store = setup(calendar({ eras: [moons] }))

    expect(store.formatBareDate({ day: 21, month: -1, year: 5 }, "Quarto")).toBe("21 Quarto 3 AL")
  })

  it("writes dates as the server does", () => {
    const eras: Era[] = [
      {
        name: "Âge des Lunes",
        acronym: "AL",
        start: { day: 1, month: 0, year: 3 },
        end: { day: 5, month: 1, year: 9 },
        resetYears: true,
        endsYear: true
      }
    ]
    const dates = [-4, 0, 2, 3, 9, 10].flatMap((year) => [
      { day: 4, month: 1, year },
      { day: 21, month: 1, year },
      { day: 21, month: -1, year }
    ])
    for (const shape of [calendar(), calendar({ eras })]) {
      const store = setup(shape)
      const { months, leapRules = [], eras = null } = shape
      const write = dateWriter({ months, leapRules, eras })
      for (const date of dates) {
        expect(write(date)).toBe(store.formatBareDate(date))
        expect(write(date, "Quarto")).toBe(store.formatBareDate(date, "Quarto"))
      }
    }
  })

  it("opens the event dialog on an orphaned event, with dates that exist", () => {
    const store = withLost()

    store.salvageEvent(store.orphanedEvents.find((e) => e.id === lost.id)!)
    expect(store.isEditEventModalOpen).toBe(true)
    expect(store.lastActiveEvent).toMatchObject({
      id: lost.id,
      startDate: { day: 21, month: 0, year: 5 },
      removedMonths: null
    })
    // A copy: the listed event is left as it was
    expect(store.orphanedEvents.find((e) => e.id === lost.id)!.startDate.month).toBe(-1)
  })

  it("opens the event dialog on a broken event, its end before the start dropped", () => {
    const store = withLost()

    store.salvageEvent(store.brokenEvents.find((e) => e.id === backwards.id)!)
    expect(store.lastActiveEvent).toMatchObject({
      startDate: backwards.startDate,
      endDate: null
    })
  })

  it("opens the delete dialog on a listed event", () => {
    const store = withLost()

    store.deleteListedEvent(store.orphanedEvents[0]!)
    expect(store.isDeleteEventModalOpen).toBe(true)
    expect(store.lastActiveEvent).toMatchObject({ id: leapless.id })
  })
})
