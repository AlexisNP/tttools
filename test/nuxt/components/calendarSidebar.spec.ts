import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarMenu, CalendarSidebarPanel, Sidebar } from "#components"
import { useToast } from "~/components/ui/toast"
import type { Era } from "@@/models/Era"
import type { Moon } from "@@/models/Moon"
import { calendar, claims, GM_ID } from "../fixtures"
import { setWindowWidth } from "../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined

/** The sidebar's date tools on `route`, the calendar (public id abc123) loaded by `viewer` */
async function mountPanel(route = "/calendars/abc123", data = calendar({ shortId: "abc123" })) {
  useCalendar().setActiveCalendar(data)
  mounted = await mountSuspended(CalendarSidebarPanel, { route, attachTo: document.body })
  await flushPromises()
}

const byTestId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.body.querySelector<T>(`[data-testid="${id}"]`)
const allByTestId = (id: string) =>
  [...document.body.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)].map((element) =>
    element.textContent!.trim()
  )

/** Opens a tab of the panel: only the open one is rendered */
async function openTab(tab: "current" | "date" | "math") {
  byTestId(`calendar-sidebar-tab-${tab}`)!.dispatchEvent(new MouseEvent("mousedown", { button: 0 }))
  await flushPromises()
}

/** Puts a clipboard in the page, whose writes `write` handles */
function mockClipboard(write: Clipboard["writeText"]) {
  const writeText = vi.fn(write)
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } })
  return writeText
}

beforeEach(() => {
  // The same calendar set again keeps its dates: each test opens it anew, from a clean URL
  useCalendar().activeCalendar = null
  window.history.replaceState({}, "", "/")
})

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  useToast().dismiss()
  user.value = null
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  setWindowWidth(1024)
})

describe("calendar sidebar panel", () => {
  it("names the calendar and its world, with the date tab open", async () => {
    await mountPanel()

    expect(byTestId("calendar-sidebar")!.getAttribute("aria-label")).toBe("Date tools")
    expect(byTestId("calendar-sidebar-name")!.textContent!.trim()).toBe("Test calendar")
    expect(byTestId("calendar-sidebar-world")!.textContent!.trim()).toBe("World: Test world")
    expect(
      ["current", "date", "math"].map((tab) =>
        byTestId(`calendar-sidebar-tab-${tab}`)!.textContent!.trim()
      )
    ).toEqual(["Current date", "Date", "Relative math"])
    expect(byTestId("calendar-sidebar-tab-date")!.getAttribute("data-state")).toBe("active")
  })

  it("shows the GM's calendar on their own page, by its database id", async () => {
    user.value = claims(GM_ID)
    await mountPanel("/my/calendars/42")

    expect(byTestId("calendar-sidebar-name")).not.toBeNull()
  })

  it("shows nothing for another calendar than the page's, or a page without one", async () => {
    await mountPanel("/calendars/other")
    expect(byTestId("calendar-sidebar")).toBeNull()
    mounted!.unmount()

    await mountPanel("/about")
    expect(byTestId("calendar-sidebar")).toBeNull()
  })

  it("copies the link to the public page, on the sidebar's date", async () => {
    const writeText = mockClipboard(async () => {})
    await mountPanel()
    useCalendar().setSidebarDate({ day: 3, month: 2, year: 7 })

    byTestId("calendar-sidebar-copy-url")!.click()

    await vi.waitFor(() =>
      expect(useToast().toasts.value[0]).toMatchObject({ title: "Link to 3 Tertio 7 copied" })
    )
    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}/calendars/abc123?day=3&month=2&year=7`
    )
  })

  it("says so when the link could not be copied", async () => {
    mockClipboard(() => Promise.reject(new Error("Denied")))
    await mountPanel()

    byTestId("calendar-sidebar-copy-url")!.click()

    await vi.waitFor(() =>
      expect(useToast().toasts.value[0]).toMatchObject({
        title: "The link could not be copied",
        variant: "destructive"
      })
    )
  })

  it("says only the GM can open the link until guests can", async () => {
    user.value = claims(GM_ID)
    await mountPanel("/my/calendars/42", calendar({ shortId: "abc123", state: "draft" }))
    expect(byTestId("calendar-sidebar-draft-hint")!.textContent!.trim()).toBe(
      "Until the calendar is published, only you can open this link."
    )
    mounted!.unmount()

    await mountPanel()
    expect(byTestId("calendar-sidebar-draft-hint")).toBeNull()
  })
})

describe("current date tab", () => {
  const moon = (name: string, hidden = false): Moon => ({
    name,
    cycle: 8,
    shift: 0,
    rounding: "round",
    color: "#fefce8",
    shadowColor: "#334155",
    hidden
  })
  const moons: Era = {
    name: "Âge des Lunes",
    acronym: "AL",
    start: { day: 1, month: 0, year: 3 },
    resetYears: true,
    endsYear: false
  }

  it("sums up today: its title, era, season and moons", async () => {
    await mountPanel(
      "/calendars/abc123",
      calendar({
        shortId: "abc123",
        weekdays: ["Lun", "Mar", "Mer"],
        eras: [moons],
        seasons: [
          { name: "Printemps", month: 1, color: "lime" },
          { name: "Hiver", month: 2 }
        ],
        moons: [moon("Semetos"), moon("Nox", true)]
      })
    )
    useCalendar().setHideMoons(false)
    await openTab("current")

    // Today, 10 Secundo 5, is year 3 of the Moons
    expect(byTestId("date-summary-title")!.textContent).toMatch(/^\S+ 10 Secundo 3 AL$/)
    expect(byTestId("date-summary-era")!.textContent!.trim()).toBe("Era: Âge des Lunes (AL)")
    expect(byTestId("date-summary-season")!.textContent!.trim()).toBe("Season: Printemps")
    expect(allByTestId("date-summary-moon")).toHaveLength(2)
    expect(allByTestId("date-summary-moon")[1]).toMatch(/^Nox \(private\): /)
  })

  it("leaves out what the calendar does not have", async () => {
    await mountPanel()
    await openTab("current")

    expect(byTestId("date-summary-title")!.textContent).toBe("10 Secundo 5")
    expect(byTestId("date-summary-era")).toBeNull()
    expect(byTestId("date-summary-season")).toBeNull()
    expect(byTestId("date-summary-moon")).toBeNull()
  })

  it("jumps back to today: viewed, selected and in the sidebar", async () => {
    await mountPanel()
    await openTab("current")
    const jump = () => byTestId<HTMLButtonElement>("calendar-sidebar-jump-current")!
    expect(jump().textContent!.trim()).toBe("Jump to current date")
    expect(jump().disabled).toBe(true)

    const store = useCalendar()
    store.jumpToDate({ day: 3, month: 0, year: 9 })
    await flushPromises()
    expect(jump().disabled).toBe(false)

    jump().click()
    await flushPromises()
    expect(store.currentRPGDate).toEqual({ day: 10, month: 1, year: 5 })
    expect(store.selectedDate).toEqual({ day: 10, month: 1, year: 5 })
    expect(store.sidebarDate).toEqual({ day: 10, month: 1, year: 5 })
    expect(jump().disabled).toBe(true)
  })

  it("can be used when only the sidebar's date is elsewhere", async () => {
    await mountPanel()
    await openTab("current")
    useCalendar().setSidebarDate({ day: 1, month: 0, year: 1 })
    await flushPromises()

    expect(byTestId<HTMLButtonElement>("calendar-sidebar-jump-current")!.disabled).toBe(false)
  })
})

describe("sidebar on a calendar's page", () => {
  it("is wider and holds the date tools", async () => {
    useCalendar().setActiveCalendar(calendar({ shortId: "abc123" }))
    mounted = await mountSuspended(Sidebar, { route: "/calendars/abc123", attachTo: document.body })
    await flushPromises()

    expect(document.body.querySelector("nav")!.classList).toContain("w-80")
    expect(byTestId("calendar-sidebar")).not.toBeNull()
  })

  it("stays narrow, without date tools, elsewhere", async () => {
    mounted = await mountSuspended(Sidebar, { route: "/about", attachTo: document.body })
    await flushPromises()

    expect(document.body.querySelector("nav")!.classList).toContain("w-fit")
    expect(byTestId("calendar-sidebar")).toBeNull()
  })

  it("opens from the calendar's menu on phones", async () => {
    setWindowWidth(375)
    useCalendar().setActiveCalendar(calendar({ shortId: "abc123" }))
    mounted = await mountSuspended(CalendarMenu, { route: "/calendars/abc123" })
    await flushPromises()

    const open = mounted.find('[data-testid="calendar-sidebar-open"]')
    expect(open.attributes("aria-label")).toBe("Open the date tools")
    await open.trigger("click")
    expect(useUiStore().isSidebarOpened).toBe(true)
    useUiStore().closeSidebar()
  })
})
