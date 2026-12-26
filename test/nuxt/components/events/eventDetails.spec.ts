import { afterEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { CalendarEventDetailsPopover } from "#components"
import { calendar, claims, GM_ID, OTHER_USER_ID } from "../../fixtures"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

let mounted: { unmount: () => void } | undefined

afterEach(() => {
  useModeration().closeReport()
  useCalendar().closeEventDetails()
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  user.value = null
})

/** The details of the calendar's first event, opened by `viewer` */
async function openDetails(viewer: string) {
  user.value = claims(viewer)
  const store = useCalendar()
  store.setActiveCalendar(calendar())
  mounted = await mountSuspended(CalendarEventDetailsPopover, { attachTo: document.body })
  const anchor = document.body.appendChild(document.createElement("button"))
  store.openEventDetails(store.baseEvents[0]!, anchor)
  await vi.waitFor(() => expect(document.querySelector(".event-popover")).not.toBeNull())
  return document.querySelector<HTMLElement>(".event-popover")!
}

describe("event details", () => {
  // An icon-only button: three dots
  it("names the GM's actions menu", async () => {
    const popover = await openDetails(GM_ID)

    expect(popover.querySelector('button[aria-label="Event actions"]')).not.toBeNull()
  })

  it("has no actions menu for visitors", async () => {
    const popover = await openDetails(OTHER_USER_ID)

    expect(popover.querySelector('button[aria-label="Event actions"]')).toBeNull()
  })

  it("lets visitors report the event, in place of the GM's menu", async () => {
    const popover = await openDetails(OTHER_USER_ID)

    const flag = popover.querySelector<HTMLElement>('button[aria-label="Report the event"]')!
    flag.click()
    await vi.waitFor(() => expect(useCalendar().isEventDetailsOpen).toBe(false))

    const event = useCalendar().baseEvents[0]!
    expect(useModeration().reportItem.value).toEqual({
      target: "event",
      targetId: event.id,
      name: event.title,
      calendarName: "Test calendar"
    })
    expect(useModeration().reportOpen.value).toBe(true)
  })

  it("never offers the GM to report their own event", async () => {
    const popover = await openDetails(GM_ID)

    expect(popover.querySelector('button[aria-label="Report the event"]')).toBeNull()
  })
})
