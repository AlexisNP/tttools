import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { CalendarManageEventsCTA, CalendarOrphansEventCard } from "#components"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { calendar } from "../../fixtures"

// Primo, Secundo (28 days), Tertio; today is 10 Secundo 5
const lost: CalendarEvent = {
  id: 20,
  title: "Lost",
  startDate: { day: 21, month: -1, year: 5 },
  removedMonths: { startDate: "Quarto" },
  repeat: { unit: "year", every: 1 },
  orphaned: true
}
const backwards: CalendarEvent = {
  id: 22,
  title: "Backwards",
  startDate: { day: 25, month: 1, year: 5 },
  endDate: { day: 3, month: 0, year: 5 }
}

beforeEach(() => {
  useCalendar().setActiveCalendar(calendar({ events: [lost, backwards] }))
})

afterEach(() => {
  document.body.innerHTML = ""
})

const mount = (event: CalendarEvent, kind: "orphaned" | "broken") =>
  mountSuspended(CalendarOrphansEventCard, { props: { event, kind } })

describe("orphaned event card", () => {
  it("shows the old date, with the deleted month's name, and why it is gone", async () => {
    const card = await mount(lost, "orphaned")

    expect(card.element.tagName).toBe("ARTICLE")
    expect(card.attributes("data-testid")).toBe("orphan-20")
    expect(card.find('[data-testid="orphan-old-date"]').text()).toBe("Was on 21 Quarto 5")
    expect(card.find('[data-testid="orphan-reason"]').text()).toBe("Its month was deleted.")
    expect(card.text()).toContain("Every year")
    // Nothing that needs dates that exist: no "in N days", no duration
    expect(card.text()).not.toMatch(/ago|in \d+ days?|lasting/i)
    expect(card.find('[data-testid="orphan-move"]').text()).toBe("Move")
  })

  it("shows an orphan's span, its days that no longer exist written as stored", async () => {
    const card = await mount(
      {
        ...lost,
        startDate: { day: 27, month: 1, year: 5 },
        endDate: { day: 30, month: 1, year: 5 }
      },
      "orphaned"
    )

    expect(card.find('[data-testid="orphan-old-date"]').text()).toBe(
      "Was from 27 Secundo 5 to 30 Secundo 5"
    )
    expect(card.find('[data-testid="orphan-reason"]').text()).toBe(
      "This day no longer exists in its month."
    )
  })

  it("shows a broken event's dates and what is wrong with them, with a Fix button", async () => {
    const card = await mount(backwards, "broken")

    expect(card.find('[data-testid="orphan-old-date"]').text()).toBe(
      "From 25 Secundo 5 to 3 Primo 5"
    )
    expect(card.find('[data-testid="orphan-reason"]').text()).toBe(
      "The end date is before the start date."
    )
    expect(card.find('[data-testid="orphan-move"]').text()).toBe("Fix")
  })

  it("opens the event dialog to move it, with dates that exist", async () => {
    const card = await mount(lost, "orphaned")

    await card.find('[data-testid="orphan-move"]').trigger("click")
    const store = useCalendar()
    expect(store.isEditEventModalOpen).toBe(true)
    expect(store.lastActiveEvent).toMatchObject({
      id: 20,
      startDate: { day: 21, month: 0, year: 5 }
    })
  })

  it("opens the delete dialog", async () => {
    const card = await mount(backwards, "broken")

    await card.find('[data-testid="orphan-delete"]').trigger("click")
    const store = useCalendar()
    expect(store.isDeleteEventModalOpen).toBe(true)
    expect(store.lastActiveEvent).toMatchObject({ id: 22 })
  })
})

describe("manage events button", () => {
  it("leads to the events page, without a count while there is nothing to fix", async () => {
    useCalendar().setActiveCalendar(calendar())
    const button = await mountSuspended(CalendarManageEventsCTA)
    const link = button.find('[data-testid="calendar-manage-events"]')

    expect(link.attributes("href")).toBe("/my/calendars/42/events")
    expect(link.text()).toBe("Manage events")
    expect(link.attributes("aria-label")).toBeUndefined()
    expect(link.find('[data-testid="count-badge"]').exists()).toBe(false)
  })

  it("counts the orphaned and broken events, in its name too", async () => {
    const button = await mountSuspended(CalendarManageEventsCTA)
    const link = button.find('[data-testid="calendar-manage-events"]')

    expect(link.attributes("href")).toBe("/my/calendars/42/events")
    expect(link.attributes("aria-label")).toBe("Manage events, 2 events to fix")
    expect(link.find('[data-testid="count-badge"]').text()).toBe("2")
  })
})
