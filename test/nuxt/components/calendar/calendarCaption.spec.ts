import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarMenu } from "#components"
import type { World } from "@@/models/World"
import { calendar, claims, GM_ID, OTHER_USER_ID } from "../../fixtures"
import { byTestId, text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

let mounted: { unmount: () => void } | undefined

async function mountMenu(viewer: string | null, world: Partial<World> = {}) {
  user.value = viewer ? claims(viewer) : null
  useCalendar().setActiveCalendar(
    calendar({ world: { id: 7, name: "Test world", gmId: GM_ID, state: "published", ...world } })
  )
  mounted = await mountSuspended(CalendarMenu, { attachTo: document.body })
  await flushPromises()
}

const lines = () => [...byTestId("calendar-caption")!.querySelectorAll("p")].map(text)

beforeEach(() => {
  useCalendar().activeCalendar = null
  window.history.replaceState({}, "", "/")
})

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  user.value = null
})

describe("calendar caption", () => {
  it.each([null, OTHER_USER_ID])(
    "names the calendar and its author to visitors (%s)",
    async (viewer) => {
      await mountMenu(viewer, { authorName: "Tarn Hollow" })

      expect(lines()).toEqual(["Test calendar", "By Tarn Hollow"])
      expect(byTestId("author-link")!.getAttribute("href")).toBe(`/users/${GM_ID}`)
    }
  )

  it("says so when the author has no public name", async () => {
    await mountMenu(null, { authorName: null })

    expect(lines()).toEqual(["Test calendar", "By an unnamed author"])
  })

  it("only names the calendar when it has no author", async () => {
    await mountMenu(null, { gmId: undefined })

    expect(lines()).toEqual(["Test calendar"])
  })

  it("is not shown to the GM", async () => {
    await mountMenu(GM_ID, { authorName: "Tarn Hollow" })

    expect(byTestId("calendar-caption")).toBeNull()
  })
})
