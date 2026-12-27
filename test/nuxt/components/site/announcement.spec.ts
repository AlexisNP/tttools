import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError } from "h3"
import type { Announcement as AnnouncementRow } from "@@/models/Announcement"
import Announcement from "~/components/global/Announcement.vue"
import { byTestId, text } from "../../helpers"

const release: AnnouncementRow = {
  id: 7,
  textFr: "<p>Nouvelle version dans <strong>deux heures</strong></p>",
  textEn: '<p>New release in <strong>two hours</strong>, <a href="/rules">read more</a></p>',
  publishedAt: "2026-12-27T12:00:00Z",
  endsAt: null
}

let current: AnnouncementRow | null
let failing: boolean
let calls: number
let visibility: DocumentVisibilityState
let mounted: { unmount: () => void } | undefined

registerEndpoint("/api/announcement", () => {
  calls++
  if (failing) throw createError({ statusCode: 500 })
  return { announcement: current }
})

async function mountStrip() {
  const before = calls
  mounted = await mountSuspended(Announcement, { attachTo: document.body })
  await vi.waitFor(() => expect(calls).toBeGreaterThan(before))
  await flushPromises()
}

function setVisibility(state: DocumentVisibilityState) {
  visibility = state
  document.dispatchEvent(new Event("visibilitychange"))
}

async function comeBack() {
  const before = calls
  setVisibility("hidden")
  await flushPromises()
  setVisibility("visible")
  await vi.waitFor(() => expect(calls).toBeGreaterThan(before))
  await flushPromises()
}

const closedCookie = () => document.cookie.match(/(?:^|; )tttools_announcement=([^;]*)/)?.[1]

beforeEach(async () => {
  current = release
  failing = false
  calls = 0
  visibility = "visible"
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility)
  document.cookie = "tttools_announcement=; path=/; max-age=0"
  clearNuxtData("announcement")
  await useNuxtApp().$i18n.setLocale("en")
})

afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  await useNuxtApp().$i18n.setLocale("en")
})

describe("announcement strip", () => {
  it("shows the text of the language chosen", async () => {
    await mountStrip()
    await vi.waitFor(() =>
      expect(text(byTestId("announcement-text"))).toBe("New release in two hours, read more")
    )

    await useNuxtApp().$i18n.setLocale("fr")
    await flushPromises()
    expect(text(byTestId("announcement-text"))).toBe("Nouvelle version dans deux heures")
    expect(byTestId("announcement-close")!.getAttribute("aria-label")).toBe("Fermer l'annonce")
  })

  it("shows nothing without an announcement, but keeps the region read aloud", async () => {
    current = null
    await mountStrip()

    expect(byTestId("announcement")).toBeNull()
    expect(byTestId("announcement-region")!.getAttribute("aria-live")).toBe("polite")
  })

  it("keeps bold and links, and drops scripts", async () => {
    current = { ...release, textEn: `${release.textEn}<script>alert(1)</script>` }
    await mountStrip()
    await vi.waitFor(() => expect(byTestId("announcement-text")).not.toBeNull())

    const shown = byTestId("announcement-text")!
    expect(text(shown.querySelector("strong"))).toBe("two hours")
    expect(shown.querySelector("a")!.getAttribute("href")).toBe("/rules")
    expect(shown.querySelector("script")).toBeNull()
  })

  it("hides once closed, and remembers it", async () => {
    await mountStrip()
    await vi.waitFor(() => expect(byTestId("announcement-close")).not.toBeNull())

    byTestId("announcement-close")!.click()
    await flushPromises()

    expect(byTestId("announcement")).toBeNull()
    expect(closedCookie()).toBe("7")
  })

  it("stays hidden on the next visit", async () => {
    document.cookie = "tttools_announcement=7; path=/"
    await mountStrip()

    expect(byTestId("announcement")).toBeNull()
  })

  it("shows a new announcement to someone who closed an older one", async () => {
    document.cookie = "tttools_announcement=6; path=/"
    await mountStrip()

    await vi.waitFor(() => expect(byTestId("announcement")).not.toBeNull())
  })

  it("reloads when the page is visible again", async () => {
    current = null
    await mountStrip()
    expect(byTestId("announcement")).toBeNull()

    current = release
    await comeBack()

    await vi.waitFor(() => expect(byTestId("announcement")).not.toBeNull())
  })

  it("stays when a reload fails", async () => {
    await mountStrip()
    await vi.waitFor(() => expect(byTestId("announcement")).not.toBeNull())

    failing = true
    await comeBack()
    await vi.waitFor(() => expect(useNuxtApp().payload._errors.announcement).toBeTruthy())
    await flushPromises()

    expect(text(byTestId("announcement-text"))).toBe("New release in two hours, read more")
  })
})
