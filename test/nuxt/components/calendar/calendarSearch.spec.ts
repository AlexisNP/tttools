import { afterEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { CalendarSearch } from "#components"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { Category } from "@@/models/Category"
import { calendar } from "../../fixtures"

let mounted: { unmount: () => void } | undefined

afterEach(() => {
  useCalendar().isAdvancedSearchOpen = false
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
})

/** The search dialog, open on a calendar */
async function openSearch(events?: CalendarEvent[]) {
  const store = useCalendar()
  store.setActiveCalendar(calendar(events ? { events } : {}))
  mounted = await mountSuspended(CalendarSearch, { attachTo: document.body })
  store.isAdvancedSearchOpen = true
  await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeNull())
}

/** Types in the search field and gives the titles found */
async function search(query: string) {
  const input = document.querySelector<HTMLInputElement>("#search")!
  input.value = query
  input.dispatchEvent(new Event("input"))
  await nextTick()
  return [...document.querySelectorAll('[role="dialog"] li h2')].map((h) => h.textContent?.trim())
}

/** A button of the dialog by its accessible name */
const button = (name: string) =>
  document.querySelector<HTMLButtonElement>(`[role="dialog"] button[aria-label="${name}"]`)!

describe("calendar search", () => {
  it("names the button showing the categories, an arrow", async () => {
    await openSearch()

    expect(button("Show the categories")).not.toBeNull()
  })

  // Icon-only buttons: their tooltips are not names
  it("names the order buttons, and says which order is on", async () => {
    await openSearch()

    expect(button("Older").getAttribute("aria-pressed")).toBe("false")
    expect(button("Newer").getAttribute("aria-pressed")).toBe("true")

    button("Older").click()
    await vi.waitFor(() => expect(button("Older").getAttribute("aria-pressed")).toBe("true"))
    expect(button("Newer").getAttribute("aria-pressed")).toBe("false")
  })

  it("shows no leftover markup", async () => {
    await openSearch()

    expect(document.querySelector('[role="dialog"]')!.textContent).not.toContain("-->")
  })

  it("finds titles whatever their accents and case", async () => {
    await openSearch([
      { id: 10, title: "Fête des lanternes", startDate: { day: 2, month: 0, year: 5 } },
      { id: 11, title: "L’Œuvre du roi", startDate: { day: 3, month: 0, year: 5 } }
    ])

    expect(await search("fete")).toEqual(["Fête des lanternes"])
    expect(await search("FÊTE DES")).toEqual(["Fête des lanternes"])
    expect(await search("l'oeuvre")).toEqual(["L’Œuvre du roi"])
  })

  it("names in its filter the categories of the guest preview, and all of them for the GM", async () => {
    const [death, feast] = calendar().categories as [Category, Category]
    await openSearch([
      {
        id: 10,
        title: "Wedding",
        startDate: { day: 2, month: 0, year: 5 },
        category: feast,
        secondaryCategories: [{ ...death, secret: true }]
      }
    ])
    const store = useCalendar()
    const filters = async () => {
      button("Show the categories").click()
      await vi.waitFor(() => expect(document.querySelector('[role="option"]')).not.toBeNull())
      const names = [...document.querySelectorAll('[role="option"]')].map((o) =>
        o.textContent?.trim()
      )
      button("Show the categories").click()
      await vi.waitFor(() => expect(document.querySelector('[role="option"]')).toBeNull())
      return names
    }
    const cards = () =>
      [...document.querySelectorAll('[data-testid="event-categories"] li')].map((item) =>
        item.textContent?.trim()
      )

    expect(await filters()).toEqual(["Mort", "Fête", "Commerce"])
    expect(cards()).toEqual(["fête", "mort"])

    store.setGuestPreview(true)
    await nextTick()
    expect(await filters()).toEqual(["Fête", "Commerce"])
    expect(cards()).toEqual(["fête"])
    expect(document.querySelector('[data-testid="event-category-secret"]')).toBeNull()
    store.setGuestPreview(false)
  })

  it("searches the words of descriptions, not their HTML", async () => {
    await openSearch([
      {
        id: 10,
        title: "Market",
        startDate: { day: 2, month: 0, year: 5 },
        description: "<p>Spices from <strong>Ostra</strong></p>"
      }
    ])

    expect(await search("ostra")).toEqual(["Market"])
    expect(await search("strong")).toEqual([])
    expect(await search("pspices")).toEqual([])
  })
})
