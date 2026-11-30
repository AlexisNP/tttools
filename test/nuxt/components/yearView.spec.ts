import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { CalendarStateYearlyLayout } from "#components"
import { calendar } from "../fixtures"

afterEach(() => {
  document.body.innerHTML = ""
})

/** "Month day" of a day button, from its month block */
const label = (tile: Element) => {
  const block = tile.closest('[data-testid="year-month"]')!
  return `${block.querySelector("h2")!.textContent!.trim()} ${tile.textContent!.trim()}`
}

/** Month block name + day number of each highlighted (selected) day in the year grid */
const highlighted = (root: Element) => [...root.querySelectorAll("button.bg-primary")].map(label)

/** Days marked as having an event */
const withEvents = (root: Element) =>
  [...root.querySelectorAll("button.after\\:bg-primary, button.after\\:bg-primary-foreground")].map(
    label
  )

/** Each month block: its name, weekday initials, blank cells before day 1 and grid columns */
const blocks = (root: Element) =>
  [...root.querySelectorAll<HTMLElement>('[data-testid="year-month"]')].map((block) => {
    const grid = block.querySelector<HTMLElement>("h2 + div")!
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
})
