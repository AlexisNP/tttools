import { afterEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarMenu, CalendarSidebarPanel, Sidebar } from "#components"
import { useToast } from "~/components/ui/toast"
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

/** Puts a clipboard in the page, whose writes `write` handles */
function mockClipboard(write: Clipboard["writeText"]) {
  const writeText = vi.fn(write)
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } })
  return writeText
}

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
