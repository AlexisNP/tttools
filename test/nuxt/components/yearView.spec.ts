import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { CalendarStateYearlyLayout } from "#components"
import { calendar } from "../fixtures"

afterEach(() => {
  document.body.innerHTML = ""
})

/** Month block name + day number of each highlighted (selected) day in the year grid */
const highlighted = (root: Element) =>
  [...root.querySelectorAll("button.bg-primary")].map((tile) => {
    const block = tile.closest(".grid-cols-7")!.parentElement!
    return `${block.querySelector(".font-medium")!.textContent!.trim()} ${tile.textContent!.trim()}`
  })

/** Days marked as having an event */
const withEvents = (root: Element) =>
  [...root.querySelectorAll("button.after\\:bg-primary, button.after\\:bg-primary-foreground")].map(
    (tile) => {
      const block = tile.closest(".grid-cols-7")!.parentElement!
      return `${block.querySelector(".font-medium")!.textContent!.trim()} ${tile.textContent!.trim()}`
    }
  )

describe("year view", () => {
  // Positions are only a sort order: 0-based (app-created) and 1-based (seed) calendars must render alike
  for (const [label, offset] of [
    ["0-based positions", 0],
    ["1-based positions", 1]
  ] as const) {
    it(`highlights today and event days in the right month (${label})`, async () => {
      const data = calendar()
      data.months = data.months.map((m) => ({ ...m, position: m.position + offset }))
      const store = useCalendar()
      store.setActiveCalendar(data)
      store.setViewType("year")

      const wrapper = await mountSuspended(CalendarStateYearlyLayout)

      // Today is 10 Secundo 5
      expect(highlighted(wrapper.element)).toEqual(["Secundo 10"])
      // Year 5: "Founding" on 1 Primo, "Long war" from 20 Primo to 5 Secundo, "Harvest" on 10 Secundo
      const range = (month: string, from: number, to: number) =>
        Array.from({ length: to - from + 1 }, (_, i) => `${month} ${from + i}`)
      expect(withEvents(wrapper.element)).toEqual([
        "Primo 1",
        ...range("Primo", 20, 30),
        ...range("Secundo", 1, 5),
        "Secundo 10"
      ])
    })
  }
})
