import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarEventsList } from "#components"
import EventsPage from "~/pages/my/calendars/[id]/events/index.vue"
import type { Calendar } from "@@/models/CalendarConfig"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { Category } from "@@/models/Category"
import { calendar, claims, events, GM_ID, OTHER_USER_ID } from "../../fixtures"
import { allByTestId, byTestId, text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

let mounted: { unmount: () => void } | undefined

const lost: CalendarEvent = {
  id: 20,
  title: "Lost",
  startDate: { day: 30, month: 1, year: 5 },
  orphaned: true
}
const backwards: CalendarEvent = {
  id: 22,
  title: "Backwards",
  startDate: { day: 25, month: 1, year: 5 },
  endDate: { day: 3, month: 0, year: 5 }
}

const titles = () =>
  allByTestId("event-row-toggle").map((row) => text(row.querySelector(".font-medium")))
const groups = () => allByTestId("events-group").map((group) => text(group.querySelector("h2")))
const row = (title: string) =>
  allByTestId("event-row").find((element) => text(element).includes(title))!
const toggle = (title: string) =>
  row(title).querySelector<HTMLElement>('[data-testid="event-row-toggle"]')!
const openTitles = () =>
  titles().filter((title) => toggle(title).getAttribute("aria-expanded") === "true")

async function click(element: HTMLElement | null) {
  element!.click()
  await flushPromises()
}

async function search(value: string) {
  const input = byTestId<HTMLInputElement>("events-search")!
  input.value = value
  input.dispatchEvent(new Event("input"))
  await flushPromises()
}

async function choose(testId: string, option: string) {
  byTestId(testId)!.dispatchEvent(
    new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" })
  )
  await flushPromises()
  const item = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (element) => text(element) === option
  )!
  item.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerType: "mouse" }))
  await flushPromises()
}

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
})

describe("events list", () => {
  async function mountList(overrides: Partial<Calendar> = {}) {
    const store = useCalendar()
    store.setActiveCalendar(calendar(overrides))
    store.setGuestPreview(false)
    store.isEditEventModalOpen = false
    store.isDeleteEventModalOpen = false
    mounted = await mountSuspended(CalendarEventsList, { attachTo: document.body })
    return store
  }

  it("groups events by category, those without one first, oldest first in each", async () => {
    await mountList()

    expect(groups()).toEqual(["No category", "Fête", "Mort"])
    expect(titles()).toEqual(["Ancient times", "Founding", "Far future", "Harvest", "Long war"])
    expect(text(byTestId("events-count"))).toBe("5 events")
    expect(text(row("Founding").querySelector('[data-testid="event-row-date"]'))).toBe("1 Primo 5")
  })

  it("lists them by date instead, keeping the open events", async () => {
    await mountList()
    await click(toggle("Harvest"))

    await click(byTestId("events-order-date"))
    expect(groups()).toEqual(["By date"])
    expect(titles()).toEqual(["Ancient times", "Founding", "Long war", "Harvest", "Far future"])
    expect(openTitles()).toEqual(["Harvest"])
    expect(text(row("Harvest").querySelector('[data-testid="event-row-details"]'))).toContain(
      "Fête"
    )

    await click(byTestId("events-order-date"))
    expect(groups()).toEqual(["By date"])
    await click(byTestId("events-order-category"))
    expect(groups()).toHaveLength(3)
  })

  it("opens one event at a time, all of them, or none", async () => {
    await mountList()
    expect(byTestId<HTMLButtonElement>("events-collapse-all")!.disabled).toBe(true)

    await click(toggle("Long war"))
    expect(openTitles()).toEqual(["Long war"])
    expect(text(row("Long war"))).toContain("From 20 Primo 5 to 5 Secundo 5")

    await click(byTestId("events-expand-all"))
    expect(openTitles()).toHaveLength(5)
    expect(byTestId<HTMLButtonElement>("events-expand-all")!.disabled).toBe(true)

    await click(toggle("Founding"))
    expect(openTitles()).toHaveLength(4)

    await click(byTestId("events-collapse-all"))
    expect(openTitles()).toEqual([])
  })

  it("leaves the descriptions of closed events out of the page", async () => {
    const description = "<p>The <strong>nets</strong> &amp; the quays</p>"
    await mountList({ events: [{ ...events()[2]!, description, location: "Low Harbour" }] })

    expect(text(byTestId("event-row-snippet"))).toBe("The nets & the quays")
    expect(document.querySelector(".content")).toBeNull()

    await click(toggle("Founding"))
    expect(document.querySelector(".content")!.innerHTML).toBe(description)
    expect(text(row("Founding"))).toContain("Low Harbour")
  })

  it("filters by text, category and visibility", async () => {
    await mountList()

    await search("wár")
    expect(titles()).toEqual(["Long war"])
    expect(text(byTestId("events-count"))).toBe("1 of 5 events")

    await search("nothing like it")
    expect(titles()).toEqual([])
    expect(text(byTestId("events-no-match"))).toBe("No event matches these filters.")

    await search("")
    await choose("events-category", "Fête")
    expect(titles()).toEqual(["Harvest"])
    await choose("events-category", "No category")
    expect(titles()).toEqual(["Ancient times", "Founding", "Far future"])
    await choose("events-visibility", "Hidden")
    expect(titles()).toEqual(["Ancient times"])
    await choose("events-visibility", "Public")
    expect(titles()).toEqual(["Founding", "Far future"])
  })

  it("marks hidden events and categories, and lists them in the guest preview too", async () => {
    const secrets = { id: 9, name: "secrets", hidden: true }
    const store = await mountList({
      categories: [secrets],
      events: [
        events()[4]!,
        { ...events()[2]!, category: secrets },
        { ...events()[1]!, category: null }
      ]
    })
    store.setGuestPreview(true)
    await flushPromises()

    const marked = titles().filter((title) =>
      row(title).querySelector('[data-testid="event-row-hidden"]')
    )
    expect(titles()).toEqual(["Ancient times", "Far future", "Founding"])
    expect(marked).toEqual(["Ancient times", "Founding"])
    expect(text(allByTestId("events-group")[1])).toContain("Hidden category")
  })

  describe("with several categories per event", () => {
    const [death, feast, trade] = calendar().categories as [Category, Category, Category]
    const startDate = { day: 1, month: 0, year: 5 }
    const wedding: CalendarEvent = {
      id: 1,
      title: "Wedding",
      startDate,
      category: feast,
      secondaryCategories: [{ ...death, secret: true }]
    }
    const market: CalendarEvent = { id: 2, title: "Market", startDate, category: trade }
    const details = (element: HTMLElement) =>
      element.querySelector<HTMLElement>('[data-testid="event-row-categories"]')
    const eyes = (element: HTMLElement | null) =>
      element!.querySelectorAll('[role="img"][aria-label="Hidden from visitors"]').length

    it("lists an event under each of its categories, and counts it once", async () => {
      await mountList({ events: [wedding, market] })

      expect(groups()).toEqual(["Commerce", "Fête", "Mort"])
      expect(titles()).toEqual(["Market", "Wedding", "Wedding"])
      expect(text(byTestId("events-count"))).toBe("2 events")

      const lines = allByTestId("event-row").slice(1)
      expect(
        lines.map((line) => text(line.querySelector('[data-testid="event-row-secret"]')))
      ).toEqual(["", "Hidden category"])

      await click(lines[0]!.querySelector<HTMLElement>('[data-testid="event-row-select"]'))
      expect(lines.map((line) => line.dataset.selected)).toEqual(["true", "true"])
      expect(text(byTestId("events-selected"))).toBe("1 event selected")
    })

    it("names them all in an open event, with a closed eye after a secret one", async () => {
      await mountList({ events: [wedding, market] })
      await click(byTestId("events-expand-all"))

      const [only, both] = allByTestId("event-row")
      expect(details(only!)).toBeNull()
      expect(text(details(both!))).toBe("Fête, Mort")
      expect(eyes(details(both!))).toBe(1)

      await click(byTestId("events-order-date"))
      expect(titles()).toHaveLength(2)
      expect(allByTestId("event-row").map((line) => text(details(line)))).toEqual(
        expect.arrayContaining(["Fête, Mort", "Commerce"])
      )
      expect(byTestId("event-row-secret")).toBeNull()
    })

    it("shows one group when filtering by a category", async () => {
      await mountList({ events: [wedding, market] })

      await choose("events-category", "Mort")
      expect(groups()).toEqual(["Mort"])
      expect(titles()).toEqual(["Wedding"])
    })

    it("fills its pages with lines, not with events", async () => {
      await mountList({
        events: Array.from({ length: 30 }, (_, index) => ({
          ...wedding,
          id: index + 1,
          title: `Event ${index + 1}`
        }))
      })

      expect(text(byTestId("events-count"))).toBe("30 events")
      expect(titles()).toHaveLength(50)
      expect(byTestId("events-pagination")).not.toBeNull()
    })
  })

  it("opens the dialogs that edit and delete an event", async () => {
    const store = await mountList()

    row("Harvest").querySelector<HTMLElement>("[aria-label='Edit \"Harvest\"']")!.click()
    expect(store.isEditEventModalOpen).toBe(true)
    expect(store.lastActiveEvent).toMatchObject({ id: 3 })

    row("Founding").querySelector<HTMLElement>("[aria-label='Delete \"Founding\"']")!.click()
    expect(store.isDeleteEventModalOpen).toBe(true)
    expect(store.lastActiveEvent).toMatchObject({ id: 1 })
  })

  it("shows 50 events a page, and goes back to the first when a filter changes", async () => {
    Element.prototype.scrollIntoView = vi.fn()
    await mountList({
      events: Array.from({ length: 60 }, (_, index) => ({
        id: index + 1,
        title: `Event ${index + 1}`,
        startDate: { day: 1, month: 0, year: index + 1 }
      }))
    })
    expect(titles()).toHaveLength(50)

    const second = [...byTestId("events-pagination")!.querySelectorAll("button")].find(
      (button) => text(button) === "2"
    )!
    await click(second)
    expect(titles()).toHaveLength(10)
    expect(titles()[0]).toBe("Event 51")
    expect(groups()).toEqual(["No category"])
    expect(text(byTestId("events-group"))).toContain("60 events")

    await search("event 1")
    expect(titles()[0]).toBe("Event 1")
    expect(byTestId("events-pagination")).toBeNull()
  })
})

describe("events page", () => {
  let nextId = 900

  beforeEach(() => {
    user.value = claims(GM_ID)
  })

  async function mountPage(overrides: Partial<Calendar> = {}, query = "") {
    const id = ++nextId
    clearNuxtData("active-calendar")
    registerEndpoint("/api/calendars/query", () => ({ data: calendar({ id, ...overrides }) }))
    mounted = await mountSuspended(EventsPage, {
      route: `/my/calendars/${id}/events${query}`,
      attachTo: document.body
    })
    await flushPromises()
    return id
  }

  it("sits under its calendar, without a notice when no date needs fixing", async () => {
    const id = await mountPage()

    expect(text(document.querySelector("h1"))).toBe("Events")
    const crumbs = [...document.querySelectorAll('nav[aria-label] a[href^="/my"]')]
    expect(crumbs.map((link) => link.getAttribute("href"))).toEqual(
      expect.arrayContaining(["/my/worlds/7", `/my/calendars/${id}`])
    )
    expect(titles()).toHaveLength(5)
    expect(byTestId("events-to-fix")).toBeNull()
  })

  it("leads to the events to fix, listing the broken ones but not the orphaned ones", async () => {
    const id = await mountPage({ events: [...events(), lost, backwards] })

    expect(text(byTestId("events-to-fix"))).toContain("2 events have dates that need fixing.")
    expect(byTestId("events-see-to-fix")!.getAttribute("href")).toBe(
      `/my/calendars/${id}/events/orphans`
    )
    expect(titles()).toContain("Backwards")
    expect(titles()).not.toContain("Lost")
  })

  it("says when the calendar has no events", async () => {
    await mountPage({ events: [] })

    expect(text(byTestId("events-empty"))).toBe("This calendar has no events yet.")
    expect(byTestId("events-search")).toBeNull()
  })

  it("puts the phone's new event button away while events are selected", async () => {
    await mountPage()
    const newEvent = () => document.querySelector("header [aria-label='New event']")!.parentElement!
    expect(newEvent().className).not.toContain("max-md:hidden")

    await click(byTestId("events-select-all"))
    expect(newEvent().className).toContain("max-md:hidden")

    await click(byTestId("events-clear-selection"))
    expect(newEvent().className).not.toContain("max-md:hidden")
  })

  describe("on several pages", () => {
    const sixty = {
      events: Array.from({ length: 60 }, (_, index) => ({
        id: index + 1,
        title: `Event ${index + 1}`,
        startDate: { day: 1, month: 0, year: index + 1 }
      }))
    }
    const pageInAddress = () => useRoute().query.page
    const goTo = (page: string) =>
      click(
        [...byTestId("events-pagination")!.querySelectorAll("button")].find(
          (button) => text(button) === page
        )!
      )

    it("opens the page in the address, and keeps the address up to date", async () => {
      Element.prototype.scrollIntoView = vi.fn()
      await mountPage(sixty, "?page=2")
      expect(titles()[0]).toBe("Event 51")

      await goTo("1")
      expect(titles()[0]).toBe("Event 1")
      await vi.waitFor(() => expect(pageInAddress()).toBeUndefined())

      await goTo("2")
      await vi.waitFor(() => expect(pageInAddress()).toBe("2"))

      await search("event")
      expect(titles()[0]).toBe("Event 1")
      await vi.waitFor(() => expect(pageInAddress()).toBeUndefined())
    })

    it("opens the last page when the address goes past it", async () => {
      await mountPage(sixty, "?page=9")

      expect(titles()[0]).toBe("Event 51")
      await vi.waitFor(() => expect(pageInAddress()).toBe("2"))
    })

    it.each(["abc", "0", "1.5"])("opens the first page for ?page=%s", async (value) => {
      await mountPage(sixty, `?page=${value}`)

      expect(titles()[0]).toBe("Event 1")
      await vi.waitFor(() => expect(pageInAddress()).toBeUndefined())
    })
  })

  it("is not for visitors", async () => {
    user.value = claims(OTHER_USER_ID)
    await mountPage()

    expect(titles()).toEqual([])
    expect(text(document.querySelector("h1"))).toBe("Calendar not found")
  })
})
