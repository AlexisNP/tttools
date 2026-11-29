import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { nextTick } from "vue"
import { CalendarStateMonthlyLayout } from "#components"
import { calendar } from "../fixtures"

afterEach(() => {
  document.body.innerHTML = ""
})

const weeks = { weekdays: ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dimanche"], weekStart: 3 }

async function mount(data = calendar(weeks)) {
  const store = useCalendar()
  store.setActiveCalendar(data)
  // The app's store outlives each test: view the calendar's today again
  store.setViewType("month")
  store.jumpToDefaultDate()
  const wrapper = await mountSuspended(CalendarStateMonthlyLayout)
  return { store, root: wrapper.element as HTMLElement }
}

/** Each row of the day grid, as day numbers with "_" for blank cells */
const gridRows = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('[data-testid="month-row"]')].map((row) =>
    [...row.children].map((cell) =>
      cell.classList.contains("blank-tile") ? "_" : cell.querySelector("span")!.textContent!.trim()
    )
  )

/** Placement of an event's bars: `grid-column` of their wrappers */
const placements = (root: HTMLElement, title: string) =>
  [...root.querySelectorAll<HTMLElement>("button.event-button")]
    .filter((button) => button.textContent!.includes(title))
    .map((button) => button.parentElement!.style.gridColumn.replace(/\s+/g, " "))

describe("month view with weeks", () => {
  // Today is 10 Secundo 5: day 475 since year 0, which started on Jeu (3).
  // 1 Secundo 5 is (3 + 475) % 7 = 2: Mer, after 2 blank cells
  it("has one column per weekday and starts the month on day 1's weekday", async () => {
    const { root } = await mount()

    const rows = gridRows(root)
    expect(rows[0]).toEqual(["_", "_", "1", "2", "3", "4", "5"])
    expect(rows[1]).toEqual(["6", "7", "8", "9", "10", "11", "12"])
    expect(rows.at(-1)).toEqual(["27", "28"])
    expect(rows.every((row) => row.length <= 7)).toBe(true)
    expect(
      root.querySelector<HTMLElement>('[data-testid="month-row"]')!.style.gridTemplateColumns
    ).toBe("repeat(7, minmax(0, 1fr))")
  })

  it("names the weekdays above their columns, full and shortened", async () => {
    const { root } = await mount()

    const header = root.querySelector('[data-testid="weekday-header"]')!
    const names = [...header.querySelectorAll("abbr")]
    expect(names.map((abbr) => abbr.title)).toEqual(weeks.weekdays)
    expect(names.at(-1)!.textContent).toContain("Dim")
    expect(names.at(-1)!.textContent).toContain("Dimanche")
  })

  it("places events in their weekday's column", async () => {
    const { root } = await mount()

    // Long war, 20 Primo → 5 Secundo: days 1-5 of Secundo, columns 3-7
    expect(placements(root, "Long war")).toEqual(["3 / span 5"])
    // Harvest, 10 Secundo: 2nd row, Ven
    expect(placements(root, "Harvest")).toEqual(["5 / span 1"])
  })

  it("moves day 1 to its weekday in other months", async () => {
    const { store, root } = await mount()

    // 1 Primo 6: day 534, (3 + 534) % 7 = 5
    store.jumpToDate({ day: 1, month: 0, year: 6 })
    await nextTick()

    expect(gridRows(root)[0]).toEqual(["_", "_", "_", "_", "_", "1", "2"])
  })

  it("keeps a month starting on the first weekday free of blank cells", async () => {
    // 1 Secundo 5 falls on (1 + 475) % 7 = 0
    const { root } = await mount(calendar({ ...weeks, weekStart: 1 }))

    expect(gridRows(root)[0]).toEqual(["1", "2", "3", "4", "5", "6", "7"])
  })
})

describe("month view without weeks", () => {
  it("has no weekday names nor blank cells", async () => {
    const { root } = await mount(calendar())

    expect(root.querySelector('[data-testid="weekday-header"]')).toBeNull()
    expect(root.querySelector(".blank-tile")).toBeNull()
    expect(gridRows(root)[0]![0]).toBe("1")
  })
})
