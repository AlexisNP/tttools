import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarOptionsCTA } from "#components"
import { useToast } from "~/components/ui/toast"
import { calendar, claims, GM_ID, OTHER_USER_ID } from "../fixtures"
import { setWindowWidth, spyDownloads, type Download } from "../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined
let downloads: Download[] = []

/** The calendar page's gear, its calendar loaded by `viewer` (the GM by default) */
async function mountGear(viewer = GM_ID) {
  user.value = claims(viewer)
  const store = useCalendar()
  store.setActiveCalendar(calendar())
  store.setViewType("month")
  store.toggleEditCalendar(false)
  mounted = await mountSuspended(CalendarOptionsCTA, { attachTo: document.body })
  await flushPromises()
}

const dialog = () => document.body.querySelector<HTMLElement>('[role="dialog"]')
const byTestId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.body.querySelector<T>(`[data-testid="${id}"]`)

async function openOptions() {
  byTestId("calendar-options")!.click()
  await vi.waitFor(() => expect(dialog()).not.toBeNull())
  await flushPromises()
}

beforeEach(() => {
  setWindowWidth(1440)
  downloads = spyDownloads()
  // The calendar as the API gives it in full: its hidden event, Ancient times, included
  registerEndpoint("/api/calendars/query", () => ({ data: calendar({ moons: [] }) }))
})

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  useToast().dismiss()
  vi.restoreAllMocks()
})

describe("calendar options", () => {
  it("open from the gear, for the calendar shown", async () => {
    await mountGear()

    expect(byTestId("calendar-options")!.getAttribute("aria-label")).toBe("Calendar options")
    await openOptions()

    expect(dialog()!.querySelector("h2")!.textContent).toContain("Calendar options")
    expect(dialog()!.textContent).toContain("Test calendar")
  })

  it("switch between the month and year views, staying open", async () => {
    await mountGear()
    await openOptions()

    expect(byTestId("options-view-month")!.getAttribute("data-state")).toBe("on")
    byTestId("options-view-year")!.click()
    await flushPromises()

    expect(useCalendar().currentConfig.viewType).toBe("year")
    expect(byTestId("options-view-year")!.getAttribute("data-state")).toBe("on")
    expect(dialog()).not.toBeNull()

    // Clicking the current view again keeps it
    byTestId("options-view-year")!.click()
    await flushPromises()
    expect(useCalendar().currentConfig.viewType).toBe("year")
  })

  it("let the GM edit the calendar from here on phones only", async () => {
    await mountGear()
    await openOptions()
    expect(byTestId("options-edit-calendar")).toBeNull()
    mounted!.unmount()
    document.body.innerHTML = ""

    setWindowWidth(375)
    await mountGear()
    await openOptions()
    byTestId("options-edit-calendar")!.click()
    await flushPromises()

    expect(useCalendar().isEditCalendarOpen).toBe(true)
    await vi.waitFor(() => expect(dialog()).toBeNull())
  })

  it("show visitors the display options only", async () => {
    setWindowWidth(375)
    await mountGear(OTHER_USER_ID)
    await openOptions()

    expect(byTestId("options-display")).not.toBeNull()
    expect(byTestId("options-export")).toBeNull()
    expect(byTestId("options-edit-calendar")).toBeNull()
  })

  it("export the calendar as it is stored, private content included", async () => {
    await mountGear()
    await openOptions()

    expect(byTestId("options-export-json")!.textContent!.trim()).toBe("Export (.json)")
    expect(byTestId("options-export-zip")!.textContent!.trim()).toBe("Export (.zip)")
    byTestId("options-export-json")!.click()
    await vi.waitFor(() => expect(downloads).toHaveLength(1))

    expect(downloads[0]!.name).toMatch(/^test-calendar-\d{4}-\d{2}-\d{2}\.json$/)
    const titles = JSON.parse(await downloads[0]!.blob.text()).calendar.events.map(
      ({ title }: { title: string }) => title
    )
    expect(titles).toContain("Ancient times")
  })

  it("export a copy for the players, without private content", async () => {
    await mountGear()
    await openOptions()

    byTestId("options-export-without-private")!.click()
    await flushPromises()
    byTestId("options-export-zip")!.click()
    await vi.waitFor(() => expect(downloads).toHaveLength(1))

    expect(downloads[0]!.name).toMatch(/\.zip$/)
    expect(downloads[0]!.blob.type).toBe("application/zip")
    const { unzipSync, strFromU8 } = await import("fflate")
    const [json] = Object.values(unzipSync(new Uint8Array(await downloads[0]!.blob.arrayBuffer())))
    const titles = JSON.parse(strFromU8(json!)).calendar.events.map(
      ({ title }: { title: string }) => title
    )
    expect(titles).toHaveLength(4)
    expect(titles).not.toContain("Ancient times")
  })

  it("say so when the file cannot be made", async () => {
    registerEndpoint("/api/calendars/query", () => ({ data: null }))
    await mountGear()
    await openOptions()

    byTestId("options-export-json")!.click()

    await vi.waitFor(() =>
      expect(useToast().toasts.value[0]).toMatchObject({
        title: "The file could not be made. Please try again.",
        variant: "destructive"
      })
    )
    expect(downloads).toEqual([])
    expect(byTestId<HTMLButtonElement>("options-export-json")!.disabled).toBe(false)
  })
})
