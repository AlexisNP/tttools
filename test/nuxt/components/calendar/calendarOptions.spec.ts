import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarOptionsCTA } from "#components"
import { useToast } from "~/components/ui/toast"
import type { Calendar } from "@@/models/CalendarConfig"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { Moon } from "@@/models/Moon"
import { calendar, character, claims, events, GM_ID, OTHER_USER_ID } from "../../fixtures"
import { setWindowWidth, spyDownloads, type Download, byTestId } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const moon = (name: string, hidden = false): Moon => ({
  name,
  cycle: 10,
  shift: 0,
  rounding: "round",
  color: "#fefce8",
  shadowColor: "#334155",
  hidden
})

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined
let downloads: Download[] = []

// Secundo has 28 days: its 30th no longer exists
const orphaned: CalendarEvent = {
  id: 20,
  title: "Lost",
  startDate: { day: 30, month: 1, year: 5 },
  orphaned: true
}
const broken: CalendarEvent = {
  id: 22,
  title: "Backwards",
  startDate: { day: 25, month: 1, year: 5 },
  endDate: { day: 3, month: 0, year: 5 }
}

/** The calendar page's gear, its calendar (with two moons) loaded by `viewer` (the GM by default) */
async function mountGear(
  viewer = GM_ID,
  moons = [moon("Semetos"), moon("Nox", true)],
  overrides: Partial<Calendar> = {}
) {
  user.value = claims(viewer)
  const store = useCalendar()
  store.setActiveCalendar(calendar({ moons, ...overrides }))
  store.setHideMoons(false)
  store.setCharacterDatesChoice("all")
  store.setGuestPreview(false)
  store.setViewType("month")
  store.toggleEditCalendar(false)
  mounted = await mountSuspended(CalendarOptionsCTA, { attachTo: document.body })
  await flushPromises()
}

const dialog = () => document.body.querySelector<HTMLElement>('[role="dialog"]')

async function openOptions() {
  byTestId("calendar-options")!.click()
  await vi.waitFor(() => expect(dialog()).not.toBeNull())
  await flushPromises()
}

/** Opens a tab of the options: only the open one is rendered */
async function openTab(tab: "display" | "export") {
  byTestId(`options-tab-${tab}`)!.dispatchEvent(new MouseEvent("mousedown", { button: 0 }))
  await flushPromises()
}

/** Turns a switch of the options on or off */
async function toggle(testId: string) {
  byTestId(testId)!.click()
  await flushPromises()
}

beforeEach(() => {
  setWindowWidth(1440)
  downloads = spyDownloads()
  // The calendar as the API gives it in full: its hidden event, Ancient times, included
  registerEndpoint("/api/calendars/query", () => ({ data: calendar({ moons: [] }) }))
})

afterEach(() => {
  useModeration().closeReport()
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

  it("show visitors the display options only, without tabs or the guest preview", async () => {
    setWindowWidth(375)
    await mountGear(OTHER_USER_ID)
    await openOptions()

    expect(byTestId("options-display")).not.toBeNull()
    expect(dialog()!.querySelector('[role="tab"]')).toBeNull()
    expect(byTestId("options-hide-moons")).not.toBeNull()
    expect(byTestId("options-guest-preview")).toBeNull()
    expect(byTestId("options-export")).toBeNull()
    expect(byTestId("options-edit-calendar")).toBeNull()
  })

  it("let visitors report the calendar or its world, in place of the options", async () => {
    await mountGear(OTHER_USER_ID)
    await openOptions()

    expect(byTestId("options-report")!.textContent).toContain("Something wrong here?")
    byTestId("report-world")!.click()
    await flushPromises()

    expect(useModeration().reportItem.value).toEqual({
      target: "world",
      targetId: 7,
      name: "Test world"
    })
    expect(useModeration().reportOpen.value).toBe(true)
    await vi.waitFor(() => expect(dialog()).toBeNull())
    mounted!.unmount()
    document.body.innerHTML = ""

    await mountGear(OTHER_USER_ID)
    await openOptions()
    byTestId("report-calendar")!.click()
    await flushPromises()
    expect(useModeration().reportItem.value).toEqual({
      target: "calendar",
      targetId: 42,
      name: "Test calendar"
    })
  })

  it("tell visitors who made the calendar, and let them report its author", async () => {
    await mountGear(OTHER_USER_ID, [], {
      world: {
        id: 7,
        name: "Test world",
        gmId: GM_ID,
        authorName: "Tarn Hollow",
        state: "published"
      }
    })
    await openOptions()

    const author = byTestId("options-author")!
    expect(author.textContent).toContain("Test calendar is a calendar by Tarn Hollow.")
    expect(author.querySelector("a")!.getAttribute("href")).toBe(`/users/${GM_ID}`)

    byTestId("report-account")!.click()
    await flushPromises()
    expect(useModeration().reportItem.value).toEqual({
      target: "account",
      accountId: GM_ID,
      name: "Tarn Hollow"
    })
  })

  it("name an author without a public name, and nobody when the calendar has none", async () => {
    await mountGear(OTHER_USER_ID)
    await openOptions()
    expect(byTestId("options-author")!.textContent).toContain("by an unnamed author.")
    mounted!.unmount()
    document.body.innerHTML = ""

    await mountGear(OTHER_USER_ID, [], {
      world: { id: 7, name: "Test world", state: "published" }
    })
    await openOptions()
    expect(byTestId("options-author")).toBeNull()
    expect(byTestId("report-account")).toBeNull()
    expect(byTestId("report-world")).not.toBeNull()
  })

  it("never offer the GM to report their own calendar", async () => {
    await mountGear()
    await openOptions()

    expect(byTestId("options-report")).toBeNull()
    expect(byTestId("options-author")).toBeNull()
  })

  it("say that events to fix are left out of the export", async () => {
    await mountGear()
    await openOptions()
    await openTab("export")
    expect(byTestId("options-export-broken")).toBeNull()
    mounted!.unmount()
    document.body.innerHTML = ""

    await mountGear(GM_ID, [], { events: [...events(), broken, orphaned] })
    await openOptions()
    await openTab("export")
    expect(byTestId("options-export-broken")!.textContent!.trim()).toBe(
      "1 event to fix will not be exported."
    )
  })

  it("show the GM a display tab, open first, and an export tab", async () => {
    await mountGear()
    await openOptions()

    expect(
      [...dialog()!.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent!.trim())
    ).toEqual(["Display", "Export"])
    expect(byTestId("options-view-month")).not.toBeNull()
    expect(byTestId("options-export-json")).toBeNull()

    await openTab("export")
    expect(byTestId("options-export-json")).not.toBeNull()
    expect(byTestId("options-view-month")).toBeNull()
  })

  it("hide the moons of the calendar, and show them again", async () => {
    await mountGear()
    await openOptions()

    await toggle("options-hide-moons")
    expect(useCalendar().hideMoons).toBe(true)
    expect(useCalendar().hasMoons).toBe(false)
    expect(byTestId("options-hide-moons")!.getAttribute("data-state")).toBe("checked")

    await toggle("options-hide-moons")
    expect(useCalendar().hasMoons).toBe(true)
  })

  it("offer to hide moons only to a calendar that has some", async () => {
    await mountGear(GM_ID, [])
    await openOptions()

    expect(byTestId("options-hide-moons")).toBeNull()
  })

  it.each([GM_ID, OTHER_USER_ID])("choose which characters' dates to show (%s)", async (viewer) => {
    const born = character(1, "Ilse", { birth: { day: 12, month: 1, year: 2 } })
    await mountGear(viewer, [], { characters: [born] })
    await openOptions()
    const store = useCalendar()
    const state = (choice: string) =>
      byTestId(`options-character-dates-${choice}`)!.getAttribute("data-state")

    expect(state("all")).toBe("on")
    expect(store.currentCharacterDates).toHaveLength(1)

    await toggle("options-character-dates-lifespan")
    expect([state("all"), state("lifespan")]).toEqual(["off", "on"])
    expect(store.currentCharacterDates).toHaveLength(0)

    await toggle("options-character-dates-none")
    await toggle("options-character-dates-none")
    expect(state("none")).toBe("on")
    expect(store.characterDatesChoice).toBe("none")
    store.setCharacterDatesChoice("all")
  })

  it.each([GM_ID, OTHER_USER_ID])("turn off the ages in events (%s)", async (viewer) => {
    const born = character(1, "Ilse", { birth: { day: 1, month: -1, year: 2 } })
    await mountGear(viewer, [], { characters: [born] })
    await openOptions()
    const checked = () => byTestId("options-event-ages")!.getAttribute("aria-checked")

    expect(checked()).toBe("true")
    await toggle("options-event-ages")
    expect(checked()).toBe("false")
    expect(useCalendar().showEventAges).toBe(false)
    await toggle("options-event-ages")
    expect(useCalendar().showEventAges).toBe(true)
  })

  it("offer the ages in events only when a birth is known", async () => {
    const died = character(1, "Ilse", { death: { day: 12, month: 1, year: 2 } })
    await mountGear(GM_ID, [], { characters: [died] })
    await openOptions()

    expect(byTestId("options-event-ages")).toBeNull()
  })

  it("offer the characters' dates only to a calendar that has some", async () => {
    await mountGear(GM_ID, [], { characters: [character(1, "Undated")] })
    await openOptions()

    expect(byTestId("options-character-dates-all")).toBeNull()
  })

  it("let the GM preview the calendar as a guest", async () => {
    await mountGear()
    await openOptions()

    await toggle("options-guest-preview")

    const store = useCalendar()
    expect(store.isGuestPreview).toBe(true)
    expect(store.allEvents.map(({ title }) => title)).not.toContain("Ancient times")
    expect(store.getMoonPhases(store.defaultDate).map(({ moon }) => moon.name)).toEqual(["Semetos"])
  })

  it("export the calendar as it is stored, private content included", async () => {
    await mountGear()
    await openOptions()
    await openTab("export")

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
    await openTab("export")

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
    await openTab("export")

    byTestId("options-export-json")!.click()

    await vi.waitFor(() =>
      expect(useToast().toasts.value[0]).toMatchObject({
        title: "The file could not be made. Try again.",
        variant: "destructive"
      })
    )
    expect(downloads).toEqual([])
    expect(byTestId<HTMLButtonElement>("options-export-json")!.disabled).toBe(false)
  })
})
