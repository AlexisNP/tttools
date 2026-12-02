import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarMenuSubnav } from "#components"
import type { Calendar } from "@@/models/CalendarConfig"
import { calendar } from "../fixtures"

beforeEach(() => {
  // The components use the app's store: each test sets its calendar and view. The store keeps
  // the viewed date in URL params: start each test from a clean URL
  window.history.replaceState({}, "", "/")
})

afterEach(() => {
  document.body.innerHTML = ""
})

// Primo, Secundo, Tertio; today is 10 Secundo 5
const seasons = [
  { name: "Été", month: 1 },
  { name: "Hiver", month: 2 }
]

async function mountSubnav(data: Calendar) {
  const store = useCalendar()
  store.setActiveCalendar(data)
  store.setViewType("month")
  // The store outlives each test: back to the calendar's today
  store.jumpToDefaultDate()
  const wrapper = await mountSuspended(CalendarMenuSubnav, { attachTo: document.body })
  return { store, wrapper }
}

describe("calendar subnav", () => {
  it("shows the viewed month's season next to the date", async () => {
    const { store, wrapper } = await mountSubnav(calendar({ seasons }))
    const box = () => wrapper.find('[data-testid="current-season"]')

    expect(box().text()).toContain("Été")
    expect(box().attributes("title")).toBe("Season: Été")
    expect(wrapper.find('[data-testid="current-season-inline"]').text()).toBe("Season: Été")

    // Into the next year: winter runs on
    store.incrementViewMonth()
    store.incrementViewMonth()
    await flushPromises()
    expect(store.currentRPGDate).toMatchObject({ month: 0, year: 6 })
    expect(box().text()).toContain("Hiver")
  })

  it("colours the leaf and the phone's square with the season's colour, the box staying neutral", async () => {
    const { store, wrapper } = await mountSubnav(
      calendar({
        seasons: [
          { name: "Été", month: 1, color: "amber" },
          { name: "Hiver", month: 2 }
        ]
      })
    )
    const leaf = () => wrapper.find('[data-testid="current-season-leaf"]')
    const inline = () => wrapper.find('[data-testid="current-season-inline-text"]')

    expect(leaf().classes()).toEqual(expect.arrayContaining(["element-amber", "text-(--bg-color)"]))
    expect(inline().classes()).toEqual(expect.arrayContaining(["bgc", "element-amber"]))
    expect(wrapper.find('[data-testid="current-season"]').classes().join(" ")).not.toMatch(
      /element-/
    )

    // Winter has no colour: a plain, dimmed leaf and no square
    store.incrementViewMonth()
    await flushPromises()
    expect(leaf().classes()).toContain("opacity-60")
    expect(leaf().classes().join(" ")).not.toMatch(/element-/)
    expect(inline().classes()).not.toContain("bgc")
  })

  it("shows no season without seasons, or outside the month view", async () => {
    const { wrapper } = await mountSubnav(calendar())
    expect(wrapper.find('[data-testid="current-season"]').exists()).toBe(false)

    const { store, wrapper: withSeasons } = await mountSubnav(calendar({ seasons }))
    store.setViewType("year")
    await flushPromises()
    expect(withSeasons.find('[data-testid="current-season"]').exists()).toBe(false)
    expect(withSeasons.find('[data-testid="current-season-inline"]').exists()).toBe(false)
  })
})
