import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { CalendarEvent as CalendarEventChip, CalendarSearchListsEventCallout } from "#components"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { calendar } from "../../fixtures"

const secret = { id: 9, name: "secret", color: "violet" as const, hidden: true }
const event = (overrides: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: 40,
  title: "Plot",
  startDate: { day: 10, month: 1, year: 5 },
  ...overrides
})

beforeEach(() => {
  useCalendar().setActiveCalendar(calendar())
})

afterEach(() => {
  document.body.innerHTML = ""
})

describe("private events", () => {
  it("draws events of a hidden category like hidden events", async () => {
    const mount = (props: { event: CalendarEvent }) => mountSuspended(CalendarEventChip, { props })

    expect((await mount({ event: event({ category: secret }) })).classes()).toContain("is-hidden")
    expect((await mount({ event: event({ hidden: true }) })).classes()).toContain("is-hidden")
    expect(
      (await mount({ event: event({ category: { ...secret, hidden: false } }) })).classes()
    ).not.toContain("is-hidden")
  })

  it("marks events of a hidden category as hidden in search results", async () => {
    const mount = (props: { event: CalendarEvent }) =>
      mountSuspended(CalendarSearchListsEventCallout, { props })

    const hidden = await mount({ event: event({ category: secret }) })
    expect(hidden.classes()).toContain("is-hidden")
    expect(hidden.text()).toContain("Hidden")

    const visible = await mount({ event: event() })
    expect(visible.classes()).not.toContain("is-hidden")
    expect(visible.text()).not.toContain("Hidden")
  })
})
