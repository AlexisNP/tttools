import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import {
  CalendarEvent as CalendarEventChip,
  CalendarEventCard,
  CalendarSearchListsEventCallout
} from "#components"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { LinkedCategory } from "@@/models/Category"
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

  it("shows an event whose private category is hidden on it, with a closed eye", async () => {
    const card = await mountSuspended(CalendarEventCard, {
      props: {
        event: event({
          category: { id: 1, name: "feasts" },
          secondaryCategories: [{ ...secret, secret: true }]
        })
      }
    })

    expect(card.classes()).not.toContain("is-hidden")
    const categories = card.findAll('[data-testid="event-categories"] li')
    expect(categories.map((item) => item.text())).toEqual(["feasts", "secret"])
    expect(
      categories.map((item) => item.find('[data-testid="event-category-secret"]').exists())
    ).toEqual([false, true])
    expect(card.find('[data-testid="event-category-secret"]').attributes("aria-label")).toBe(
      "Hidden from visitors"
    )
  })

  it("has no list of categories without any", async () => {
    const card = await mountSuspended(CalendarEventCard, {
      props: { event: event({ category: null, secondaryCategories: [] }) }
    })
    expect(card.find('[data-testid="event-categories"]').exists()).toBe(false)
  })

  it("names the categories that make an event private, not its main one", async () => {
    const reason = async (...secondaryCategories: LinkedCategory[]) => {
      let text = ""
      await mountSuspended(
        defineComponent(() => {
          const privateCategoriesText = usePrivateCategoriesText()
          text = privateCategoriesText(
            { category: { id: 1, name: "feasts" }, secondaryCategories },
            "hiddenByCategoryTooltip"
          )
          return () => null
        })
      )
      return text
    }
    const plots = { id: 8, name: "plots", hidden: true }

    expect(await reason(secret, { ...plots, secret: true })).toBe(
      "This event is visible only to game masters, because its category Secret is hidden."
    )
    expect(await reason(plots, secret)).toBe(
      "This event is visible only to game masters, because its categories Plots and Secret are hidden."
    )
  })
})
