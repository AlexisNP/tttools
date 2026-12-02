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
