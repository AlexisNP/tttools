import { afterEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CategoryPicker } from "#components"
import { allByTestId, byTestId, text } from "../../helpers"

const categories = [
  { id: 1, name: "battles", color: "red" as const, hidden: false },
  { id: 2, name: "feasts", color: "amber" as const, hidden: false },
  { id: 3, name: "notes", color: "black" as const, hidden: true }
]

describe("CategoryPicker", () => {
  const mountPicker = async (chosen: number[]) => {
    const picker = await mountSuspended(CategoryPicker, {
      attachTo: document.body,
      props: {
        kind: "event" as const,
        categories,
        max: 2,
        fullText: "An event has at most 2 categories.",
        modelValue: chosen,
        secretIds: [] as number[],
        "onUpdate:modelValue": (modelValue: number[]) => picker.setProps({ modelValue }),
        "onUpdate:secretIds": (secretIds: number[]) => picker.setProps({ secretIds })
      }
    })
    unmount = () => picker.unmount()
    return picker
  }
  let unmount: () => void
  afterEach(() => unmount())

  const tick = async (name: string) => {
    allByTestId("event-category-option")
      .find((option) => text(option) === name)!
      .querySelector("button")!
      .click()
    await flushPromises()
  }

  it("names its parts after what it is for, and stops at the number given, with its text", async () => {
    const picker = await mountPicker([1])
    expect(picker.html()).not.toContain("character")
    await picker.get('[data-testid="event-category-add"]').trigger("click")
    await vi.waitFor(() => expect(byTestId("event-category-options")).not.toBeNull())
    expect(text(byTestId("event-category-full"))).toBe("")

    await tick("Notes")
    expect(picker.props("modelValue")).toEqual([1, 3])
    expect(text(byTestId("event-category-full"))).toBe("An event has at most 2 categories.")
    await tick("Battles")
    expect(picker.props("modelValue")).toEqual([3])
  })

  it("hides one category, and forgets that once it is removed", async () => {
    const picker = await mountPicker([2, 1])
    const all = (name: string) => picker.findAll(`[data-testid="event-category-${name}"]`)
    expect(all("secret").map((eye) => eye.attributes("aria-label"))).toEqual([
      "Hide Battles from visitors",
      "Hide Feasts from visitors"
    ])
    await all("secret")[1]!.trigger("click")
    expect(picker.props("secretIds")).toEqual([2])
    expect(all("secret")[1]!.attributes("aria-label")).toBe("Show Feasts to visitors")

    await all("remove")[1]!.trigger("click")
    await flushPromises()
    expect([picker.props("modelValue"), picker.props("secretIds")]).toEqual([[1], []])
  })
})
