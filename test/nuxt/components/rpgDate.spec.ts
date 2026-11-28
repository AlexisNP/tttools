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
})
