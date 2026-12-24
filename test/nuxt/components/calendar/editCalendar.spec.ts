import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { readBody } from "h3"
import { CalendarDialogEditActiveCalendar, CalendarEditCTA } from "#components"
import type { Calendar } from "@@/models/CalendarConfig"
import { calendar } from "../../fixtures"

const mounted: { unmount(): void }[] = []

beforeEach(() => {
  const store = useCalendar()
  store.setActiveCalendar(calendar())
  store.toggleEditCalendar(false)
  // As the calendar page loads it
  useNuxtData<{ data: Calendar }>("active-calendar").data.value = { data: calendar() }
})

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.innerHTML = ""
})

const dialog = () => document.body.querySelector<HTMLElement>('[role="alertdialog"]')

describe("edit calendar button", () => {
  it("opens the edit dialog", async () => {
    const wrapper = await mountSuspended(CalendarEditCTA)
    mounted.push(wrapper)

    expect(wrapper.find("button").attributes("aria-label")).toBe("Edit the calendar")
    await wrapper.find("button").trigger("click")
    expect(useCalendar().isEditCalendarOpen).toBe(true)
  })
})

describe("edit dialog of the calendar page", () => {
  async function mountDialog() {
    registerEndpoint("/api/calendars/query", () => ({
      data: calendar({
        name: "Renamed calendar",
        categories: [{ id: 1, name: "Morts", color: "black", hidden: true }]
      })
    }))
    let body: Record<string, unknown> | undefined
    registerEndpoint("/api/calendars/42", {
      method: "PATCH",
      handler: async (event) => (body = await readBody(event))
    })
    const wrapper = await mountSuspended(CalendarDialogEditActiveCalendar, {
      attachTo: document.body
    })
    mounted.push(wrapper)
    useCalendar().toggleEditCalendar(true)
    await flushPromises()
    return { wrapper, body: () => body }
  }

  it("edits the page's calendar, its categories included, in its world", async () => {
    await mountDialog()

    expect(dialog()!.querySelector("h2")!.textContent).toContain("Test world")
    expect(dialog()!.querySelector("h2")!.textContent).toContain("Test calendar")
    const tabs = [...dialog()!.querySelectorAll('[role="tab"]')].map((tab) =>
      tab.textContent!.trim()
    )
    expect(tabs).toContain("Categories")
  })

  it("closes on cancel, without saving", async () => {
    const { body } = await mountDialog()

    ;[...dialog()!.querySelectorAll("button")]
      .find((b) => b.textContent!.trim() === "Cancel")!
      .click()
    await flushPromises()

    expect(useCalendar().isEditCalendarOpen).toBe(false)
    expect(body()).toBeUndefined()
  })

  it("saves, closes and shows the saved calendar on the page", async () => {
    const { body } = await mountDialog()

    dialog()!
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { cancelable: true }))
    await flushPromises()
    await flushPromises()

    expect(body()).toMatchObject({ name: "Test calendar", categories: expect.any(Array) })
    const store = useCalendar()
    await vi.waitFor(() => expect(store.isEditCalendarOpen).toBe(false))
    // Loaded again
    expect(store.activeCalendar?.name).toBe("Renamed calendar")
    expect(store.categories).toEqual([{ id: 1, name: "Morts", color: "black", hidden: true }])
    expect(useNuxtData<{ data: Calendar }>("active-calendar").data.value?.data.name).toBe(
      "Renamed calendar"
    )
  })
})
