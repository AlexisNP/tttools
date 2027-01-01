import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarSidebarPanel } from "#components"
import type { CalendarCharacter } from "@@/models/Characters"
import type { RPGDate } from "@@/models/Date"
import { calendar, character, claims, GM_ID } from "../../fixtures"
import { byTestId, text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const day = (day: number, month: number, year: number): RPGDate => ({ day, month, year })

const people = () => [
  character(1, "Mira Vale", { birth: day(12, 1, 2) }),
  character(2, "Orsel", { birth: day(1, -1, 1) }),
  character(3, "Hask", { birth: day(3, 1, 0), death: day(18, 1, 4) }),
  character(4, "Éloi", { birth: day(20, 1, 5) }),
  character(5, "Nene", { birth: day(9, 1, 5) }),
  character(6, "No birth", { death: day(18, 1, 4) })
]

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined

async function mountAges(characters: CalendarCharacter[] = people()) {
  const isGm = Boolean(user.value)
  useCalendar().setActiveCalendar(calendar({ shortId: "abc123", characters }))
  mounted = await mountSuspended(CalendarSidebarPanel, {
    route: isGm ? "/my/calendars/42" : "/calendars/abc123",
    attachTo: document.body
  })
  const tab = byTestId("calendar-sidebar-tab-ages")
  tab?.dispatchEvent(new MouseEvent("mousedown", { button: 0 }))
  await flushPromises()
}

const rowElements = () => [
  ...document.querySelectorAll<HTMLElement>("[data-testid=calendar-ages-row]")
]
const rows = () => rowElements().map((row) => [...row.querySelectorAll("a, p")].map(text).join(" "))
const pin = (name: string) =>
  document.querySelector<HTMLButtonElement>(`button[aria-label="Pin ${name}"]`)!
async function search(value: string) {
  await mounted!.get("[data-testid=calendar-ages-search]").setValue(value)
}

beforeEach(() => {
  useCalendar().activeCalendar = null
  localStorage.clear()
  window.history.replaceState({}, "", "/")
})
afterEach(() => {
  useCalendar().setGuestPreview(false)
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  user.value = null
  localStorage.clear()
})

describe("ages tab", () => {
  it("gives each character's age on the sidebar's date, and follows it", async () => {
    await mountAges()
    expect(text(byTestId("calendar-ages-date"))).toBe("10 Secundo 5")
    expect(rows()).toEqual([
      "Éloi Not born yet",
      "Hask Died at 4, on 18 Secundo 4",
      "Mira Vale 2",
      "Nene Under 1",
      "No birth Birth date unknown",
      "Orsel Birth year only 3 or 4"
    ])

    useCalendar().selectDate(day(12, 1, 5))
    await flushPromises()
    expect(text(byTestId("calendar-ages-date"))).toBe("12 Secundo 5")
    expect(rows()[2]).toBe("Mira Vale 3")
  })

  it("goes to the first day of an event opened, only while it is open itself", async () => {
    await mountAges()
    const store = useCalendar()
    const event = (startDate: RPGDate) => ({ ...store.baseEvents[0]!, startDate })
    const anchor = document.body.appendChild(document.createElement("button"))

    store.openDetails({ kind: "event", event: event(day(14, 1, 5)) }, anchor)
    await flushPromises()
    expect(text(byTestId("calendar-ages-date"))).toBe("14 Secundo 5")
    expect(store.selectedDate).toEqual(day(14, 1, 5))
    store.openDetails({ kind: "event", event: event(day(2, 1, 5)) }, anchor)
    await flushPromises()
    expect(text(byTestId("calendar-ages-date"))).toBe("2 Secundo 5")
    store.closeDetails()

    byTestId("calendar-sidebar-tab-date")!.dispatchEvent(new MouseEvent("mousedown", { button: 0 }))
    await flushPromises()
    store.openDetails({ kind: "event", event: event(day(14, 1, 5)) }, anchor)
    await flushPromises()
    expect(store.sidebarDate).toEqual(day(2, 1, 5))
    store.closeDetails()
  })

  it("says what is known of a year-only birth or death", async () => {
    await mountAges([
      character(1, "A", { birth: day(1, -1, 5) }),
      character(2, "B", { birth: day(3, 1, 1), death: day(1, -1, 5) }),
      character(3, "C", { birth: day(3, 1, 1), death: day(1, -1, 4) }),
      character(4, "D", { birth: day(3, 1, 4), death: day(1, -1, 4) }),
      character(5, "E", { birth: day(3, 1, 4), death: day(4, 1, 4) })
    ])
    expect(rows()).toEqual([
      "A Born this year",
      "B Died this year, at 3 or 4",
      "C Died at 2 or 3, in 4",
      "D Died before turning 1, in 4",
      "E Died before turning 1, on 4 Secundo 4"
    ])
  })

  it("is there only when a birth is known, and gives way to the date tab", async () => {
    await mountAges(people().slice(5))
    expect(byTestId("calendar-sidebar-tab-ages")).toBeNull()
    mounted!.unmount()
    useCalendar().activeCalendar = null

    user.value = claims(GM_ID)
    await mountAges([character(1, "Veil", { birth: day(1, 1, 1), hidden: true })])
    expect(byTestId("calendar-ages")).not.toBeNull()

    useCalendar().setGuestPreview(true)
    await flushPromises()
    expect(byTestId("calendar-sidebar-tab-ages")).toBeNull()
    expect(byTestId("calendar-sidebar-tab-date")!.dataset.state).toBe("active")
    expect(byTestId("sidebar-date-year")).not.toBeNull()
  })

  it("starts on the date tab again in another calendar", async () => {
    await mountAges()
    expect(useCalendar().sidebarTab).toBe("ages")
    useCalendar().setActiveCalendar(calendar({ shortId: "abc123", characters: people() }))
    expect(useCalendar().sidebarTab).toBe("ages")
    useCalendar().setActiveCalendar(calendar({ id: 43, characters: people() }))
    expect(useCalendar().sidebarTab).toBe("date")
  })

  it("moves a pinned character to the top, and the focus with its button", async () => {
    await mountAges()
    expect(pin("Orsel").getAttribute("aria-pressed")).toBe("false")
    pin("Orsel").click()
    await flushPromises()

    expect(rows()[0]).toContain("Orsel")
    expect(pin("Orsel").getAttribute("aria-pressed")).toBe("true")
    expect(document.activeElement).toBe(pin("Orsel"))

    pin("Orsel").click()
    await flushPromises()
    expect(rows().at(-1)).toContain("Orsel")
    expect(document.activeElement).toBe(pin("Orsel"))
  })

  it("finds a character by name, whatever the accents", async () => {
    await mountAges()
    await search("eloi")
    expect(rows()).toEqual(["Éloi Not born yet"])
    await search("nobody")
    expect(rows()).toEqual([])
    expect(text(byTestId("calendar-ages-none"))).toBe("No character has this name.")
    await search("")
    expect(rows()).toHaveLength(6)
  })

  it("finds a character without a known birth, who has no pin", async () => {
    await mountAges([...people(), character(7, "Undated", { birth: null, death: null })])
    await search("no birth")
    expect(rows()).toEqual(["No birth Birth date unknown"])
    expect(pin("No birth")).toBeNull()
    await search("undated")
    expect(rows()).toEqual(["Undated Birth date unknown"])
  })

  it("shows fifty characters at a time", async () => {
    const many = Array.from({ length: 120 }, (_, index) =>
      character(index + 1, `Guard ${index + 1}`, { birth: day(1, 1, 1) })
    )
    await mountAges(many)
    expect(rows()).toHaveLength(50)

    byTestId("calendar-ages-more")!.click()
    await flushPromises()
    expect(rows()).toHaveLength(100)
    expect(text(document.activeElement as HTMLElement)).toBe("Guard 51")
    byTestId("calendar-ages-more")!.click()
    await flushPromises()
    expect(rows()).toHaveLength(120)
    expect(byTestId("calendar-ages-more")).toBeNull()

    pin("Guard 90").click()
    await flushPromises()
    await search("guard")
    expect(rows()).toHaveLength(50)
    pin("Guard 90").click()
    await flushPromises()
    expect(document.activeElement).toBe(byTestId("calendar-ages-search"))
  })

  it("goes to a birth from the portrait's menu, closing the sheet and an open card", async () => {
    await mountAges()
    const store = useCalendar()
    const anchor = document.body.appendChild(document.createElement("button"))
    store.openDetails({ kind: "event", event: store.baseEvents[0]! }, anchor)
    useUiStore().isSidebarOpened = true
    await flushPromises()

    document.querySelector<HTMLElement>('button[aria-label="Actions for Mira Vale"]')!.click()
    await flushPromises()
    byTestId("character-menu-birth")!.click()
    await flushPromises()

    expect(store.currentRPGDate).toEqual(day(12, 1, 2))
    expect(text(byTestId("calendar-ages-date"))).toBe("12 Secundo 2")
    expect(store.isDetailsOpen).toBe(false)
    expect(useUiStore().isSidebarOpened).toBe(false)
  })

  it("links to the character: the GM's page for them, the public one for others", async () => {
    const links = () => rowElements().map((row) => row.querySelector("a")!.getAttribute("href"))
    await mountAges(people().slice(0, 1))
    expect(links()).toEqual(["/characters/character-1"])
    mounted!.unmount()

    user.value = claims(GM_ID)
    await mountAges(people().slice(0, 1))
    expect(links()).toEqual(["/my/characters/1"])
  })

  it("tells the GM what visitors do not see, except in the guest preview", async () => {
    user.value = claims(GM_ID)
    const life = { birth: day(3, 1, 1), death: day(3, 1, 4) }
    await mountAges([
      character(1, "A", { ...life, hidden: true, hiddenBirth: true }),
      character(2, "B", { ...life, hiddenBirth: true, hiddenDeath: true }),
      character(3, "C", { ...life, hiddenDeath: true }),
      character(4, "D", { ...life, moderation: { hiddenAt: "2026-12-27" } }),
      character(5, "E", { ...life, categories: [{ id: 4, name: "traitors", hidden: true }] })
    ])
    const marks = () => rowElements().map((row) => text(row.querySelector("p:last-of-type")))
    expect(marks()).toEqual([
      "Private character",
      "Birth hidden from visitors",
      "Death hidden from visitors",
      "This character is hidden by moderation",
      "Private character"
    ])
    useCalendar().selectDate(day(1, 1, 4))
    await flushPromises()
    expect(rows()[2]).toBe("C 2")

    useCalendar().selectDate(day(10, 1, 5))
    useCalendar().setGuestPreview(true)
    await flushPromises()
    expect(rows()).toEqual(["B Birth date unknown", "C 4"])
  })
})
