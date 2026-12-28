import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { CalendarStateYearlyLayout } from "#components"
import { calendar, character } from "../../fixtures"

afterEach(() => {
  document.body.innerHTML = ""
})

/** "Month day" of a day button, from its month block */
const label = (tile: Element) => {
  const block = tile.closest('[data-testid="year-month"]')!
  // The day number, without the screen reader's note on leap days
  return `${block.querySelector("h2")!.textContent!.trim()} ${tile.querySelector("span")!.textContent!.trim()}`
}

/** Month block name + day number of each highlighted (selected) day in the year grid */
const highlighted = (root: Element) =>
  [...root.querySelectorAll('button[aria-pressed="true"]')].map(label)

/** Days marked as having an event */
const withEvents = (root: Element) => [...root.querySelectorAll("button[data-events]")].map(label)

/** Each month block: its name, weekday initials, blank cells before day 1 and grid columns */
const blocks = (root: Element) =>
  [...root.querySelectorAll<HTMLElement>('[data-testid="year-month"]')].map((block) => {
    const grid = block.querySelector<HTMLElement>(":scope > div")!
    return {
      name: block.querySelector("h2")!.textContent!.trim(),
      initials: [...grid.querySelectorAll("abbr")].map((abbr) => abbr.textContent!.trim()),
      blanks: grid.querySelectorAll(".year-blank").length,
      columns: grid.style.gridTemplateColumns
    }
  })

describe("year view", () => {
  // Positions are only a sort order: 0-based (app-created) and 1-based (seed) calendars must render alike
  for (const [label, offset] of [
    ["0-based positions", 0],
    ["1-based positions", 1]
  ] as const) {
    it(`highlights today and event days in the right month (${label})`, async () => {
      const data = calendar()
      data.months = data.months.map((m) => ({ ...m, position: m.position + offset }))
      const store = useCalendar()
      store.setActiveCalendar(data)
      store.setViewType("year")

      const wrapper = await mountSuspended(CalendarStateYearlyLayout)

      // Today is 10 Secundo 5
      expect(highlighted(wrapper.element)).toEqual(["Secundo 10"])
      // Year 5: "Founding" on 1 Primo, "Long war" from 20 Primo to 5 Secundo, "Harvest" on 10 Secundo
      const range = (month: string, from: number, to: number) =>
        Array.from({ length: to - from + 1 }, (_, i) => `${month} ${from + i}`)
      expect(withEvents(wrapper.element)).toEqual([
        "Primo 1",
        ...range("Primo", 20, 30),
        ...range("Secundo", 1, 5),
        "Secundo 10"
      ])
    })
  }

  it("marks births and deaths like events, not birthdays", async () => {
    const store = useCalendar()
    store.setActiveCalendar(
      calendar({
        events: [],
        characters: [
          character(1, "Ilse", {
            birth: { day: 12, month: 1, year: 2 },
            death: { day: 20, month: 2, year: 5 }
          }),
          character(2, "Newborn", { birth: { day: 14, month: 0, year: 5 } })
        ]
      })
    )
    store.setViewType("year")
    store.jumpToDefaultDate()

    const wrapper = await mountSuspended(CalendarStateYearlyLayout)
    expect(withEvents(wrapper.element)).toEqual(["Primo 14", "Tertio 20"])
  })

  it("names each day button by its full date, and marks today and the selected day", async () => {
    const store = useCalendar()
    store.setActiveCalendar(calendar())
    store.setViewType("year")
    store.jumpToDefaultDate()
    store.selectDate({ day: 3, month: 0, year: 5 })

    const wrapper = await mountSuspended(CalendarStateYearlyLayout)
    const day = (name: string) =>
      [...wrapper.element.querySelectorAll("button")].find(
        (button) => button.querySelector(".sr-only")?.textContent?.trim() === name
      )

    expect(day("10 Secundo 5")?.getAttribute("aria-current")).toBe("date")
    expect(day("10 Secundo 5")?.getAttribute("aria-pressed")).toBe("false")
    expect(day("3 Primo 5")?.getAttribute("aria-current")).toBeNull()
    expect(day("3 Primo 5")?.getAttribute("aria-pressed")).toBe("true")
    expect(day("3 Primo 5")?.querySelector('[aria-hidden="true"]')?.textContent).toBe("3")
  })

  it("draws 7 columns and no weekdays for a calendar without weeks", async () => {
    const store = useCalendar()
    store.setActiveCalendar(calendar())
    store.setViewType("year")

    const wrapper = await mountSuspended(CalendarStateYearlyLayout)

    for (const block of blocks(wrapper.element)) {
      expect(block).toMatchObject({ initials: [], blanks: 0, columns: "repeat(7, minmax(0, 1fr))" })
    }
  })

  it("puts each month's days under their weekday for a calendar with weeks", async () => {
    const store = useCalendar()
    store.setActiveCalendar(
      calendar({ weekdays: ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim", "Énd"], weekStart: 3 })
    )
    store.setViewType("year")
    store.jumpToDefaultDate()

    const wrapper = await mountSuspended(CalendarStateYearlyLayout)

    // Year 5 starts on day 445: (3 + 445) % 8 = 0, then +30 (Primo) and +28 (Secundo) days
    const initials = ["L", "M", "M", "J", "V", "S", "D", "É"]
    const columns = "repeat(8, minmax(0, 1fr))"
    expect(blocks(wrapper.element)).toEqual([
      { name: "Primo", initials, blanks: 0, columns },
      { name: "Secundo", initials, blanks: 6, columns },
      { name: "Tertio", initials, blanks: 2, columns }
    ])
  })

  describe("leap days and extra days", () => {
    // Primo, the Feast (a day every 4 years, outside the week), Secundo (29 days every 4
    // years), the Fair (2 days in the week), Tertio
    const leapCalendar = calendar({
      weekdays: ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"],
      weekStart: 0,
      today: { day: 10, month: 2, year: 5 },
      months: [
        { id: 1, name: "Primo", days: 30, position: 0 },
        { id: 4, name: "Feast", days: 0, position: 1, kind: "extra", inWeek: false },
        { id: 2, name: "Secundo", days: 28, position: 2 },
        { id: 5, name: "Fair", days: 2, position: 3, kind: "extra" },
        { id: 3, name: "Tertio", days: 31, position: 4 }
      ],
      leapRules: [
        { month: 1, days: 1, every: 4, offset: 0 },
        { month: 2, days: 1, every: 4, offset: 0 }
      ]
    })
    const view = async (year: number) => {
      const store = useCalendar()
      store.setActiveCalendar(leapCalendar)
      store.setViewType("year")
      store.jumpToDate({ day: 1, month: 0, year })
      return (await mountSuspended(CalendarStateYearlyLayout)).element as HTMLElement
    }
    const days = (root: Element, name: string) =>
      [...root.querySelectorAll('[data-testid="year-month"]')]
        .find((block) => block.querySelector("h2")!.textContent!.trim() === name)!
        .querySelectorAll("button").length
    const leapDays = (root: Element) => [...root.querySelectorAll("button.leap-day")].map(label)

    it("leaves out extra days missing from a year, and leap days", async () => {
      const root = await view(5)

      expect(blocks(root).map((block) => block.name)).toEqual([
        "Primo",
        "Secundo",
        "Fair",
        "Tertio"
      ])
      expect(days(root, "Secundo")).toBe(28)
      expect(leapDays(root)).toEqual([])
      expect(root.querySelector('[data-testid="leap-year"]')).toBeNull()
    })

    it("shows and marks them in leap years", async () => {
      const root = await view(4)

      expect(blocks(root).map((block) => block.name)).toEqual([
        "Primo",
        "Feast",
        "Secundo",
        "Fair",
        "Tertio"
      ])
      expect(days(root, "Secundo")).toBe(29)
      expect(leapDays(root)).toEqual(["Feast 1", "Secundo 29"])
      expect(root.querySelector('[data-testid="leap-year"]')!.textContent).toContain(
        "Leap year · 93 days"
      )
    })

    it("tells extra days apart, without weekdays when outside the week", async () => {
      const root = await view(4)
      const [, feast, , fair] = blocks(root)
      const notes = [...root.querySelectorAll('[data-testid="extra-days"]')].map((note) =>
        note.textContent!.trim()
      )

      expect(notes).toEqual(["Days outside the week", "Days outside the months"])
      expect(feast).toMatchObject({ initials: [], blanks: 0 })
      expect(fair!.initials).toHaveLength(7)
    })
  })

  describe("eras", () => {
    // The Moons end on 12 Secundo 5, and the year with them: Tertio 5 never happens
    const shortened = calendar({
      eras: [
        {
          name: "Âge des Lunes",
          acronym: "AL",
          start: { day: 1, month: 0, year: 3 },
          end: { day: 12, month: 1, year: 5 },
          resetYears: true,
          endsYear: true
        }
      ]
    })
    const view = async (year: number) => {
      const store = useCalendar()
      store.setActiveCalendar(shortened)
      store.setViewType("year")
      store.jumpToDate({ day: 1, month: 0, year })
      return (await mountSuspended(CalendarStateYearlyLayout)).element as HTMLElement
    }

    it("ends the year with the era, and says so", async () => {
      const root = await view(5)

      expect(blocks(root).map((block) => block.name)).toEqual(["Primo", "Secundo"])
      const secundo = [...root.querySelectorAll('[data-testid="year-month"]')][1]!
      expect(secundo.querySelectorAll("button")).toHaveLength(12)
      expect(root.querySelector('[data-testid="short-year"]')!.textContent).toContain(
        "Year cut short by an era · 42 days"
      )
    })

    it("leaves the other years whole", async () => {
      const root = await view(4)

      expect(blocks(root).map((block) => block.name)).toEqual(["Primo", "Secundo", "Tertio"])
      expect(root.querySelector('[data-testid="short-year"]')).toBeNull()
    })
  })
})
