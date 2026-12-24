import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarInputEventCategory } from "#components"
import type { Category } from "@@/models/Category"
import { calendar } from "../../fixtures"

const options = () =>
  [...document.body.querySelectorAll('[role="option"]')].map((o) => o.textContent?.trim())

async function mount(modelValue?: Category) {
  const onUpdate = vi.fn()
  const wrapper = await mountSuspended(CalendarInputEventCategory, {
    props: { placeholder: "Add a primary category", modelValue, "onUpdate:modelValue": onUpdate },
    attachTo: document.body
  })
  return { wrapper, onUpdate }
}

async function open() {
  const mounted = await mount()
  await mounted.wrapper.find("button").trigger("click")
  await flushPromises()
  return mounted
}

beforeEach(() => {
  useCalendar().setActiveCalendar(calendar())
})

afterEach(() => {
  document.body.innerHTML = ""
})

describe("EventCategory input", () => {
  // A combobox takes no name from its text: screen readers called it an unnamed button
  it("is a button named by its placeholder, or by the category chosen", async () => {
    const empty = (await mount()).wrapper.find("button")
    expect(empty.attributes("role")).toBeUndefined()
    expect(empty.attributes("aria-label")).toBeUndefined()
    expect(empty.text()).toBe("Add a primary category")

    const chosen = await mount({ id: 3, name: "commerce", color: "amber" })
    expect(chosen.wrapper.find("button").attributes("aria-label")).toBe("Category: Commerce")
  })

  it("shows the placeholder, then the calendar's categories when opened", async () => {
    const { wrapper } = await open()

    expect(wrapper.text()).toContain("Add a primary category")
    expect(options()).toEqual(["Mort", "Fête", "Commerce"])
  })

  // Regression: the list kept the categories the input was mounted with
  it("lists the categories the calendar has now", async () => {
    const { wrapper } = await mount()
    useCalendar().setActiveCalendar(
      calendar({ categories: [{ id: 4, name: "guerre", color: "red" }] })
    )
    await wrapper.find("button").trigger("click")
    await flushPromises()

    expect(options()).toEqual(["Guerre"])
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

  it("removes the category, and gives the focus back to the list's button", async () => {
    const { wrapper, onUpdate } = await mount({ id: 3, name: "commerce", color: "amber" })
    const remove = wrapper.find('[data-testid="remove-category"]')
    expect(remove.attributes("aria-label")).toBe("Remove the category")

    await remove.trigger("click")

    expect(onUpdate).toHaveBeenCalledWith(null)
    expect(document.activeElement).toBe(wrapper.find("button").element)
    expect(document.body.querySelector('[role="option"]')).toBeNull()
  })

  it("has nothing to remove without a category", async () => {
    const { wrapper } = await mount()
    expect(wrapper.find('[data-testid="remove-category"]').exists()).toBe(false)
  })
})
