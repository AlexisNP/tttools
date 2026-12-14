import { afterEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { CalendarSearch } from "#components"
import { calendar } from "../fixtures"

let mounted: { unmount: () => void } | undefined

afterEach(() => {
  useCalendar().isAdvancedSearchOpen = false
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
})

/** The search dialog, open on a calendar */
async function openSearch() {
  const store = useCalendar()
  store.setActiveCalendar(calendar())
  mounted = await mountSuspended(CalendarSearch, { attachTo: document.body })
  store.isAdvancedSearchOpen = true
  await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeNull())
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
})
