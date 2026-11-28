import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarInputEventCategory } from "#components"
import { calendar } from "../fixtures"

const options = () =>
  [...document.body.querySelectorAll('[role="option"]')].map((o) => o.textContent?.trim())

async function open() {
  const onUpdate = vi.fn()
  const wrapper = await mountSuspended(CalendarInputEventCategory, {
    props: { placeholder: "Add a primary category", "onUpdate:modelValue": onUpdate },
    attachTo: document.body
  })
  await wrapper.find('[role="combobox"]').trigger("click")
  await flushPromises()
  return { wrapper, onUpdate }
}

beforeEach(() => {
  useCalendar().setActiveCalendar(calendar())
})

afterEach(() => {
  document.body.innerHTML = ""
})

describe("EventCategory input", () => {
  it("shows the placeholder, then the calendar's categories when opened", async () => {
    const { wrapper } = await open()

    expect(wrapper.text()).toContain("Add a primary category")
    expect(options()).toEqual(["Mort", "Fête", "Commerce"])
  })

  it("filters the categories as you type", async () => {
    await open()
    const search = document.body.querySelector<HTMLInputElement>(
      'input[placeholder="Search categories"]'
    )!

    search.value = "fê"
    search.dispatchEvent(new Event("input"))
    await flushPromises()

    expect(options()).toEqual(["Fête"])
  })

  it("selects a category and closes", async () => {
    const { onUpdate } = await open()

    document.body.querySelectorAll<HTMLElement>('[role="option"]')[2]!.click()
    await flushPromises()

    expect(onUpdate).toHaveBeenCalledWith({ id: 3, name: "commerce", color: "amber" })
    expect(document.body.querySelector('[role="option"]')).toBeNull()
  })
})
