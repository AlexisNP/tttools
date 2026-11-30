import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarInputRPGDate } from "#components"
import type { RPGDate } from "@@/models/Date"
import { calendar } from "../fixtures"

const body = () => document.body

beforeEach(() => {
  useCalendar().setActiveCalendar(calendar())
})

afterEach(() => {
  document.body.innerHTML = ""
})

async function mountDate(props: Record<string, unknown> = {}) {
  const onUpdate = vi.fn()
  const wrapper = await mountSuspended(CalendarInputRPGDate, {
    props: { ...props, "onUpdate:modelValue": onUpdate },
    attachTo: document.body
  })
  // The popover trigger is itself a <button> wrapping the date and clear buttons
  const inner = () => wrapper.findAll("div.flex > button")
  return { wrapper, onUpdate, inner }
}

describe("RPGDate input", () => {
  it("shows the placeholder when empty", async () => {
    const { wrapper } = await mountDate({
      modelValue: null,
      placeholder: "Start date"
    })

    expect(wrapper.text()).toContain("Start date")
  })

  it("fills in today's date on first click", async () => {
    const { onUpdate, inner } = await mountDate({
      modelValue: null,
      placeholder: "Start date"
    })

    await inner()[0]!.trigger("click")

    expect(onUpdate).toHaveBeenCalledWith({ day: 10, month: 1, year: 5 })
  })

  it("fills in the initial date when one is given", async () => {
    const { onUpdate, inner } = await mountDate({
      modelValue: null,
      initialDate: { day: 3, month: 2, year: 7 }
    })

    await inner()[0]!.trigger("click")

    expect(onUpdate).toHaveBeenCalledWith({ day: 3, month: 2, year: 7 })
  })

  it("shows the date with the month's name", async () => {
    const { wrapper } = await mountDate({
      modelValue: { day: 3, month: 2, year: 7 }
    })

    expect(wrapper.text()).toContain("3 Tertio 7")
  })

  it("can be cleared, unless required", async () => {
    const optional = await mountDate({ modelValue: { day: 3, month: 2, year: 7 } })
    await optional.inner()[1]!.trigger("click")
    expect(optional.onUpdate).toHaveBeenCalledWith(null)

    const required = await mountDate({ modelValue: { day: 3, month: 2, year: 7 }, required: true })
    expect(required.inner()).toHaveLength(1)
  })

  it("lists the days of the date's month and picks one", async () => {
    const date: RPGDate = { day: 3, month: 1, year: 5 }
    const { wrapper } = await mountDate({ modelValue: date })

    await wrapper.find("button").trigger("click")
    await flushPromises()

    const dayButtons = [...body().querySelectorAll<HTMLButtonElement>(".grid-cols-7 button")]
    expect(dayButtons).toHaveLength(28) // Secundo
    dayButtons[14]!.click()

    expect(date.day).toBe(15)
  })

  describe("with leap days and extra days", () => {
    // Primo, the Feast (a day every 4 years), Secundo (29 days every 4 years), Tertio
    beforeEach(() => {
      useCalendar().setActiveCalendar(
        calendar({
          today: { day: 10, month: 2, year: 5 },
          months: [
            { id: 1, name: "Primo", days: 30, position: 0 },
            { id: 4, name: "Feast", days: 0, position: 1, kind: "extra", inWeek: false },
            { id: 2, name: "Secundo", days: 28, position: 2 },
            { id: 3, name: "Tertio", days: 31, position: 3 }
          ],
          leapRules: [
            { month: 1, days: 1, every: 4, offset: 0 },
            { month: 2, days: 1, every: 4, offset: 0 }
          ]
        })
      )
    })

    const open = async (date: RPGDate) => {
      const { wrapper } = await mountDate({ modelValue: date })
      await wrapper.find("button").trigger("click")
      await flushPromises()
    }
    const dayButtons = () => [...body().querySelectorAll<HTMLButtonElement>(".grid-cols-7 button")]
    const monthNames = async () => {
      body()
        .querySelector<HTMLElement>('[role="combobox"]')!
        .dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
      await flushPromises()
      return [...body().querySelectorAll('[role="option"]')].map((option) =>
        option.textContent!.trim().replace(/\s+/g, " ")
      )
    }

    it("offers the leap day in leap years only, marked", async () => {
      await open({ day: 3, month: 2, year: 4 })

      expect(dayButtons()).toHaveLength(29)
      expect(dayButtons().at(-1)!.title).toBe("Leap day: only in some years")
      expect(dayButtons().filter((button) => button.title)).toHaveLength(1)
    })

    it("offers extra days in the years that have them, labelled", async () => {
      await open({ day: 3, month: 2, year: 4 })
      expect(await monthNames()).toEqual([
        "Primo",
        "Feast · Days outside the months",
        "Secundo",
        "Tertio"
      ])
    })

    it("leaves extra days out of the other years", async () => {
      await open({ day: 3, month: 2, year: 5 })
      expect(await monthNames()).toEqual(["Primo", "Secundo", "Tertio"])
    })

    it("moves to the nearest date that exists when the year changes", async () => {
      const leapDay = reactive<RPGDate>({ day: 29, month: 2, year: 4 })
      await mountDate({ modelValue: leapDay })

      leapDay.year = 5
      await flushPromises()
      expect(leapDay).toEqual({ day: 28, month: 2, year: 5 })

      const feast = reactive<RPGDate>({ day: 1, month: 1, year: 8 })
      await mountDate({ modelValue: feast })

      feast.year = 9
      await flushPromises()
      expect(feast).toEqual({ day: 1, month: 2, year: 9 })
    })
  })
})
