import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarMenu, CalendarSidebarPanel, Sidebar } from "#components"
import { useToast } from "~/components/ui/toast"
import type { Era } from "@@/models/Era"
import { calendar, claims, GM_ID } from "../../fixtures"
import { setWindowWidth, byTestId, text } from "../../helpers"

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

/** Opens a tab of the panel: only the open one is rendered */
async function openTab(tab: "date" | "math" | "ages") {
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
  clearNuxtState("calendar-sidebar-math")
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
  it("names the calendar, with the date tab open", async () => {
    await mountPanel()

    expect(byTestId("calendar-sidebar")!.getAttribute("aria-label")).toBe("Date tools")
    expect(byTestId("calendar-sidebar-name")!.textContent!.trim()).toBe("Test calendar")
    expect(
      ["date", "math"].map((tab) => byTestId(`calendar-sidebar-tab-${tab}`)!.textContent!.trim())
    ).toEqual(["Date", "Relative math"])
    expect(byTestId("calendar-sidebar-tab-date")!.getAttribute("data-state")).toBe("active")
  })

  it("shows the GM's calendar on their own page, by its database id", async () => {
    user.value = claims(GM_ID)
    await mountPanel("/my/calendars/42")

    expect(byTestId("calendar-sidebar-name")).not.toBeNull()
  })

  it("tells visitors who made the calendar, but not its GM", async () => {
    const world = { id: 7, name: "Test world", gmId: GM_ID, authorName: "Tarn Hollow" }
    await mountPanel("/calendars/abc123", calendar({ shortId: "abc123", world }))
    expect(text(byTestId("calendar-sidebar-author"))).toBe("By Tarn Hollow")
    expect(byTestId("calendar-sidebar-author")!.querySelector("a")!.getAttribute("href")).toBe(
      `/users/${GM_ID}`
    )
    mounted!.unmount()

    user.value = claims(GM_ID)
    await mountPanel("/my/calendars/42", calendar({ shortId: "abc123", world }))
    expect(byTestId("calendar-sidebar-name")).not.toBeNull()
    expect(byTestId("calendar-sidebar-author")).toBeNull()
  })

  it("shows nothing for another calendar than the page's, or a page without one", async () => {
    await mountPanel("/calendars/other")
    expect(byTestId("calendar-sidebar")).toBeNull()
    mounted!.unmount()

    await mountPanel("/about")
    expect(byTestId("calendar-sidebar")).toBeNull()
  })

  it("shows nothing for a calendar loaded only for its dates, until it is loaded in full", async () => {
    const { setActiveCalendar, setDatesCalendar } = useCalendar()
    setDatesCalendar(calendar({ shortId: "abc123", state: undefined, world: undefined }))
    mounted = await mountSuspended(CalendarSidebarPanel, {
      route: "/calendars/abc123",
      attachTo: document.body
    })
    expect(byTestId("calendar-sidebar")).toBeNull()

    setActiveCalendar(calendar({ shortId: "abc123" }))
    await flushPromises()
    expect(byTestId("calendar-sidebar")).not.toBeNull()
    expect(byTestId("calendar-sidebar-draft-hint")).toBeNull()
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
      "Only you can open this link until the calendar and its world are public."
    )
    mounted!.unmount()

    await mountPanel()
    expect(byTestId("calendar-sidebar-draft-hint")).toBeNull()
  })

  it("leads the GM to the calendar's events, on both of its pages, but not visitors", async () => {
    user.value = claims(GM_ID)
    for (const route of ["/my/calendars/42", "/calendars/abc123"]) {
      await mountPanel(route)
      expect(byTestId("calendar-manage-events")!.getAttribute("href")).toBe(
        "/my/calendars/42/events"
      )
      mounted!.unmount()
      useCalendar().activeCalendar = null
    }

    user.value = null
    await mountPanel()
    expect(byTestId("calendar-sidebar-copy-url")).not.toBeNull()
    expect(byTestId("calendar-manage-events")).toBeNull()
  })
})

describe("date tab", () => {
  const moonsEra: Era = {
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

  const field = (name: string) => byTestId(`sidebar-date-${name}`)!
  const text = (name: string) => field(name).textContent!.trim().replace(/\s+/g, " ")
  const yearInput = () => field("year") as HTMLInputElement
  const click = async (name: string) => {
    field(name).click()
    await flushPromises()
  }
  const typeYear = async (year: string) => {
    yearInput().value = year
    yearInput().dispatchEvent(new Event("input"))
    await flushPromises()
  }
  /** Opens a select of the tab, and picks the option whose text includes `label` */
  const pick = async (name: string, label: string) => {
    field(name).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
    await flushPromises()
    const options = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')]
    const option = options.find((option) => option.textContent!.includes(label))!
    option.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
    await flushPromises()
  }

  it("opens on the sidebar's date, today first", async () => {
    await mountPanel()

    expect(yearInput().value).toBe("5")
    expect(text("month")).toBe("Secundo")
    expect(text("day")).toBe("Day 10")
    expect(text("distance")).toBe("Today")
    expect(byTestId("sidebar-date-era")).toBeNull()
  })

  it("steps a day, a month or a year at a time, across months and years", async () => {
    await mountPanel()
    const store = useCalendar()

    store.setSidebarDate({ day: 28, month: 1, year: 5 })
    await click("day-next")
    expect(store.sidebarDate).toEqual({ day: 1, month: 2, year: 5 })
    await click("day-prev")
    await click("day-prev")
    expect(store.sidebarDate).toEqual({ day: 27, month: 1, year: 5 })

    store.setSidebarDate({ day: 30, month: 0, year: 5 })
    await click("month-next")
    expect(store.sidebarDate).toEqual({ day: 28, month: 1, year: 5 })
    await click("month-prev")
    await click("month-prev")
    expect(store.sidebarDate).toEqual({ day: 28, month: 2, year: 4 })

    await click("year-next")
    expect(store.sidebarDate).toEqual({ day: 28, month: 2, year: 5 })
    expect(yearInput().value).toBe("5")
    expect(text("month")).toBe("Tertio")
    expect(text("day")).toBe("Day 28")
  })

  it("picks a year, a month and a day, moving nothing else", async () => {
    await mountPanel()
    const store = useCalendar()

    await typeYear("9")
    await pick("month", "Primo")
    await pick("day", "Day 30")
    expect(store.sidebarDate).toEqual({ day: 30, month: 0, year: 9 })
    expect(store.selectedDate).toEqual({ day: 10, month: 1, year: 5 })
    expect(store.currentRPGDate).toEqual({ day: 10, month: 1, year: 5 })

    // Secundo is shorter: its last day
    await pick("month", "Secundo")
    expect(store.sidebarDate).toEqual({ day: 28, month: 1, year: 9 })
  })

  it("keeps the year field as typed until it reads as a year", async () => {
    await mountPanel()

    // Emptied, as when the field is cleared to type another year
    await typeYear("")
    expect(yearInput().value).toBe("")
    expect(useCalendar().sidebarDate.year).toBe(5)
    await typeYear("-12")
    expect(useCalendar().sidebarDate.year).toBe(-12)
  })

  it("says how far the date is from the current date, in days too past a month", async () => {
    await mountPanel()
    const store = useCalendar()

    store.setSidebarDate({ day: 11, month: 1, year: 5 })
    await flushPromises()
    expect(text("distance")).toBe("Tomorrow")

    store.setSidebarDate({ day: 10, month: 1, year: 2005 })
    await flushPromises()
    // 2000 years of 89 days
    expect(text("distance")).toBe("In 2000 year(s) · 178,000 days")

    store.setSidebarDate({ day: 10, month: 0, year: 5 })
    await flushPromises()
    expect(text("distance")).toBe("1 month(s) ago · 30 days")
  })

  it("follows the selected day", async () => {
    await mountPanel()

    useCalendar().selectDate({ day: 3, month: 2, year: 7 })
    await flushPromises()
    expect(yearInput().value).toBe("7")
    expect(text("day")).toBe("Day 3")
  })

  it("jumps to the date: viewed and selected", async () => {
    await mountPanel()
    const store = useCalendar()
    const jump = () => byTestId<HTMLButtonElement>("calendar-sidebar-jump-date")!
    expect(jump().textContent!.trim()).toBe("Jump to date")
    expect(jump().disabled).toBe(true)

    store.setSidebarDate({ day: 3, month: 2, year: 7 })
    await flushPromises()
    expect(jump().disabled).toBe(false)

    jump().click()
    await flushPromises()
    expect(store.currentRPGDate).toEqual({ day: 3, month: 2, year: 7 })
    expect(store.selectedDate).toEqual({ day: 3, month: 2, year: 7 })
    expect(jump().disabled).toBe(true)
  })

  it("jumps back to today: viewed, selected and the sidebar's date", async () => {
    await mountPanel()
    const store = useCalendar()
    const today = () => byTestId<HTMLButtonElement>("calendar-sidebar-jump-today")!
    expect(today().textContent!.trim()).toBe("Today")
    expect(today().disabled).toBe(true)

    store.jumpToDate({ day: 3, month: 0, year: 9 })
    await flushPromises()
    expect(today().disabled).toBe(false)

    today().click()
    await flushPromises()
    expect(store.currentRPGDate).toEqual({ day: 10, month: 1, year: 5 })
    expect(store.selectedDate).toEqual({ day: 10, month: 1, year: 5 })
    expect(store.sidebarDate).toEqual({ day: 10, month: 1, year: 5 })
    expect(yearInput().value).toBe("5")
    expect(today().disabled).toBe(true)
  })

  it("can go back to today when only the sidebar's date is elsewhere", async () => {
    await mountPanel()
    useCalendar().setSidebarDate({ day: 1, month: 0, year: 1 })
    await flushPromises()

    expect(byTestId<HTMLButtonElement>("calendar-sidebar-jump-today")!.disabled).toBe(false)
  })

  describe("with eras", () => {
    const mountWithEras = () =>
      mountPanel("/calendars/abc123", calendar({ shortId: "abc123", eras: [moonsEra, newAge] }))

    it("shows the year in the date's era, and follows the date into the next", async () => {
      await mountWithEras()

      // Today, 10 Secundo 5, is year 3 of the Moons
      expect(text("era")).toBe("Âge des Lunes (AL)")
      expect(yearInput().value).toBe("3")

      // The Moons end their year on 12 Secundo 5: the next day is 1 Primo 6, year 1 AN
      useCalendar().setSidebarDate({ day: 12, month: 1, year: 5 })
      await click("day-next")
      expect(useCalendar().sidebarDate).toEqual({ day: 1, month: 0, year: 6 })
      expect(text("era")).toBe("Nouvel Âge (AN)")
      expect(yearInput().value).toBe("1")
    })

    it("reads the year typed in the chosen era's count, even past its end", async () => {
      await mountWithEras()

      await typeYear("2")
      expect(useCalendar().sidebarDate.year).toBe(4)
      expect(byTestId("sidebar-date-era-year")).toBeNull()

      // Year 10 of the Moons is plain year 12, in the New Age: the field keeps the Moons' count
      await typeYear("10")
      expect(useCalendar().sidebarDate.year).toBe(12)
      expect(text("era")).toBe("Âge des Lunes (AL)")
      expect(text("era-year")).toBe("That is year 7 AN")
    })

    it("moves the date into the era picked, keeping the year's number", async () => {
      await mountWithEras()

      await pick("era", "Nouvel Âge")
      // Year 3 of the New Age is plain year 8
      expect(useCalendar().sidebarDate).toEqual({ day: 10, month: 1, year: 8 })
      expect(yearInput().value).toBe("3")

      await pick("era", "No era")
      expect(useCalendar().sidebarDate.year).toBe(3)
    })
  })
})

describe("relative math tab", () => {
  const field = (name: string) => byTestId(`sidebar-math-${name}`)!
  const text = (name: string) => field(name).textContent!.trim().replace(/\s+/g, " ")
  const button = (name: string) => field(name) as HTMLButtonElement
  const click = async (name: string) => {
    field(name).click()
    await flushPromises()
  }
  const typeAmount = async (amount: string) => {
    const input = field("amount") as HTMLInputElement
    input.value = amount
    input.dispatchEvent(new Event("input"))
    await flushPromises()
  }
  const unitOptions = async () => {
    field("unit").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
    await flushPromises()
    return [...document.body.querySelectorAll<HTMLElement>('[role="option"]')]
  }
  const pickUnit = async (label: string) => {
    const option = (await unitOptions()).find((option) => option.textContent!.trim() === label)!
    option.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
    await flushPromises()
  }
  const mountMath = async (data = calendar({ shortId: "abc123" })) => {
    await mountPanel("/calendars/abc123", data)
    await openTab("math")
  }

  it("works from the sidebar's date, a day later at first", async () => {
    await mountMath()

    expect(text("start")).toBe("10 Secundo 5")
    expect(text("result")).toBe("11 Secundo 5")
  })

  it("adds and subtracts days, months and years", async () => {
    await mountMath()
    useCalendar().setSidebarDate({ day: 31, month: 2, year: 5 })

    await click("subtract")
    await pickUnit("month")
    // Secundo has 28 days
    expect(text("result")).toBe("28 Secundo 5")

    await typeAmount("4")
    await pickUnit("years")
    expect(text("result")).toBe("31 Tertio 1")

    await click("add")
    await typeAmount("400")
    await pickUnit("days")
    // 1 Primo 6, then 399 days: 4 years of 89 days, and 43 days (30 of Primo, 13 of Secundo)
    expect(text("result")).toBe("14 Secundo 10")
  })

  it("offers weeks only to calendars with weeks, and names units by the amount", async () => {
    await mountMath()
    expect((await unitOptions()).map((option) => option.textContent!.trim())).toEqual([
      "day",
      "month",
      "year"
    ])
    mounted!.unmount()
    document.body.innerHTML = ""

    useCalendar().activeCalendar = null
    await mountMath(calendar({ shortId: "abc123", weekdays: ["Un", "Deux", "Trois"] }))
    await typeAmount("2")
    expect((await unitOptions()).map((option) => option.textContent!.trim())).toEqual([
      "days",
      "weeks",
      "months",
      "years"
    ])
    await pickUnit("weeks")
    // 2 weeks of 3 days
    expect(text("result")).toMatch(/^\S+ 16 Secundo 5$/)
  })

  it("refuses an amount that is not a whole number, or past the limit", async () => {
    await mountMath()

    await typeAmount("1.5")
    expect(text("error")).toBe("Error: A whole number, up to 1,000,000.")
    expect(field("amount").getAttribute("aria-invalid")).toBe("true")
    expect(byTestId("sidebar-math-result")).toBeNull()

    await typeAmount("1000001")
    expect(byTestId("sidebar-math-error")).not.toBeNull()

    // Emptied, to type another amount: nothing to say yet
    await typeAmount("")
    expect(byTestId("sidebar-math-error")).toBeNull()
    expect(byTestId("sidebar-math-result")).toBeNull()

    await typeAmount("1000000")
    expect(byTestId("sidebar-math-error")).toBeNull()
    expect(byTestId("sidebar-math-result")).not.toBeNull()
  })

  it("jumps to the result, leaving the sidebar's date as it is", async () => {
    await mountMath()
    const store = useCalendar()
    await typeAmount("30")

    await click("jump")
    expect(store.currentRPGDate).toEqual({ day: 12, month: 2, year: 5 })
    expect(store.selectedDate).toEqual({ day: 12, month: 2, year: 5 })
    expect(store.sidebarDate).toEqual({ day: 10, month: 1, year: 5 })
    expect(text("result")).toBe("12 Tertio 5")
    expect(button("jump").disabled).toBe(true)
  })

  it("makes the result the sidebar's date, to go on from there", async () => {
    await mountMath()
    await typeAmount("30")

    await click("use")
    expect(useCalendar().sidebarDate).toEqual({ day: 12, month: 2, year: 5 })
    expect(text("start")).toBe("12 Tertio 5")
    expect(text("result")).toBe("11 Primo 6")
    // The view and the selection stay
    expect(useCalendar().selectedDate).toEqual({ day: 10, month: 1, year: 5 })

    await typeAmount("0")
    expect(button("use").disabled).toBe(true)
  })

  it("keeps the operation while another tab is open", async () => {
    await mountMath()
    await click("subtract")
    await typeAmount("7")

    await openTab("date")
    await openTab("math")
    expect((field("amount") as HTMLInputElement).value).toBe("7")
    expect(field("subtract").getAttribute("data-state")).toBe("on")
    expect(text("result")).toBe("3 Secundo 5")
  })
})

describe("sidebar on a calendar's page", () => {
  it("is wider and holds the date tools from lg", async () => {
    setWindowWidth(1280)
    useCalendar().setActiveCalendar(calendar({ shortId: "abc123" }))
    mounted = await mountSuspended(Sidebar, { route: "/calendars/abc123", attachTo: document.body })
    await flushPromises()

    expect(document.body.querySelector("nav")!.classList).toContain("lg:w-80")
    expect(byTestId("calendar-sidebar")).not.toBeNull()
  })

  it("leaves the date tools to the sheet below lg", async () => {
    setWindowWidth(900)
    useCalendar().setActiveCalendar(calendar({ shortId: "abc123" }))
    mounted = await mountSuspended(Sidebar, { route: "/calendars/abc123", attachTo: document.body })
    await flushPromises()

    expect(byTestId("calendar-sidebar")).toBeNull()
  })

  it("stays narrow, without date tools, elsewhere", async () => {
    mounted = await mountSuspended(Sidebar, { route: "/about", attachTo: document.body })
    await flushPromises()

    expect(document.body.querySelector("nav")!.classList).not.toContain("lg:w-80")
    expect(byTestId("calendar-sidebar")).toBeNull()
  })

  it("names the phone sheet after the button that opens it", async () => {
    setWindowWidth(375)
    mounted = await mountSuspended(Sidebar, { route: "/about", attachTo: document.body })
    useUiStore().openSidebar()
    await flushPromises()

    const dialog = document.body.querySelector('[role="dialog"]')!
    const title = document.getElementById(dialog.getAttribute("aria-labelledby")!)
    expect(title?.textContent?.trim()).toBe("Menu")
    expect(dialog.hasAttribute("aria-describedby")).toBe(false)
    useUiStore().closeSidebar()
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

  it("opens from the calendar's menu below lg, where the sidebar stays narrow", async () => {
    setWindowWidth(900)
    useCalendar().setActiveCalendar(calendar({ shortId: "abc123" }))
    mounted = await mountSuspended(CalendarMenu, { route: "/calendars/abc123" })
    await flushPromises()

    await mounted.find('[data-testid="calendar-sidebar-open"]').trigger("click")
    expect(useUiStore().isSidebarOpened).toBe(true)
    useUiStore().closeSidebar()
  })
})
