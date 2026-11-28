import { afterEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarInputTodaySelect } from "#components"
import type { RPGDate } from "@@/models/Date"

// The months as entered in the calendar creation form, in their final order
const availableMonths = [
  { name: "Primo", days: 30, position: 0 },
  { name: "Secundo", days: 28, position: 1 },
  { name: "Tertio", days: 31, position: 2 }
]

afterEach(() => {
  document.body.innerHTML = ""
})

async function mountSelect(today: RPGDate) {
  const wrapper = await mountSuspended(CalendarInputTodaySelect, {
    props: { modelValue: today, availableMonths, "onUpdate:modelValue": vi.fn() },
    attachTo: document.body
  })
  const pick = async (name: string) => {
    await wrapper.find('button[aria-haspopup="menu"]').trigger("keydown", { key: "Enter" })
    await flushPromises()
    const item = [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (i) => i.textContent?.trim() === name
    )!
    item.click()
    await flushPromises()
  }
  return { wrapper, pick }
}

describe("TodaySelect", () => {
  it("stores the picked month as its index in the year (0 = first month)", async () => {
    const today: RPGDate = { day: 1, month: 0, year: 1 }
    const { pick } = await mountSelect(today)

    await pick("Tertio")
    expect(today.month).toBe(2)

    await pick("Primo")
    expect(today.month).toBe(0)
  })

  it("shows the name of the stored month", async () => {
    const { wrapper } = await mountSelect({ day: 1, month: 1, year: 1 })

    expect(wrapper.find('button[aria-haspopup="menu"]').text()).toBe("Secundo")
  })

  it("can pick the last month", async () => {
    // reactive, like the creation form's skeleton, so the label follows the in-place change
    const today = reactive<RPGDate>({ day: 1, month: 0, year: 1 })
    const { wrapper, pick } = await mountSelect(today)

    await pick("Tertio")

    expect(today.month).toBe(2)
    expect(wrapper.find('button[aria-haspopup="menu"]').text()).toBe("Tertio")
  })
})
