import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError } from "h3"
import type { Component } from "vue"
import SharedPage from "~/pages/calendars/[id].vue"
import OwnPage from "~/pages/my/calendars/[id]/index.vue"
import EventsPage from "~/pages/my/calendars/[id]/events/index.vue"
import OrphansPage from "~/pages/my/calendars/[id]/events/orphans.vue"
import { claims, GM_ID } from "../../fixtures"
import { text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const pages: [string, Component][] = [
  ["/calendars/tides", SharedPage],
  ["/my/calendars/42", OwnPage],
  ["/my/calendars/42/events", EventsPage],
  ["/my/calendars/42/events/orphans", OrphansPage]
]

const captured = vi.fn()
let stop: () => void
let mounted: { unmount: () => void } | undefined

async function mountPage(route: string, page: Component, statusCode?: number) {
  registerEndpoint("/api/calendars/query", () => {
    if (statusCode) throw createError({ statusCode })
    return { data: null }
  })
  mounted = await mountSuspended(page, { route, attachTo: document.body })
  await flushPromises()
}

beforeEach(() => {
  user.value = claims(GM_ID)
  clearNuxtData("active-calendar")
  captured.mockClear()
  stop = useNuxtApp().hook("vue:error", captured)
})
afterEach(() => {
  stop()
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  user.value = null
})

describe.each(pages)("%s", (route, page) => {
  it("shows an error, not a missing calendar, when it cannot load", async () => {
    await mountPage(route, page, 500)
    await vi.waitFor(() => expect(captured).toHaveBeenCalled())
    expect(captured.mock.calls[0]![0]).toMatchObject({ statusCode: 500, fatal: true })
  })

  it.each([undefined, 400])("is not found without a calendar (%s)", async (statusCode) => {
    await mountPage(route, page, statusCode)
    await vi.waitFor(() => expect(text(document.querySelector("h1"))).toBe("Calendar not found"))
    expect(captured).not.toHaveBeenCalled()
  })
})
