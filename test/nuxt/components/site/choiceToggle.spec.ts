import { describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { ChoiceToggle } from "#components"

const options = [
  { value: "private", label: "Private" },
  { value: "public", label: "Public" }
]

function mountToggle() {
  return mountSuspended(ChoiceToggle, {
    props: { modelValue: "private", options, itemTestId: "choice", itemClass: "px-4" },
    attrs: { "aria-label": "Visibility", class: "justify-start" }
  })
}

describe("ChoiceToggle", () => {
  it("shows its options, the chosen one on", async () => {
    const wrapper = await mountToggle()

    const items = wrapper.findAll("button")
    expect(items.map((item) => item.text())).toEqual(["Private", "Public"])
    expect(items.map((item) => item.attributes("data-state"))).toEqual(["on", "off"])
    expect(items.map((item) => item.attributes("data-testid"))).toEqual([
      "choice-private",
      "choice-public"
    ])
    expect(items[0]!.classes()).toContain("px-4")
  })

  it("puts the name and the classes on the group", async () => {
    const wrapper = await mountToggle()

    expect(wrapper.attributes("aria-label")).toBe("Visibility")
    expect(wrapper.classes()).toContain("justify-start")
  })

  it("gives the option clicked", async () => {
    const wrapper = await mountToggle()

    await wrapper.get('[data-testid="choice-public"]').trigger("click")
    expect(wrapper.emitted("update:modelValue")).toEqual([["public"]])
  })

  it("keeps the chosen option on when it is clicked again", async () => {
    const wrapper = await mountToggle()

    await wrapper.get('[data-testid="choice-private"]').trigger("click")
    expect(wrapper.emitted("update:modelValue")).toBeUndefined()
    expect(wrapper.get('[data-testid="choice-private"]').attributes("data-state")).toBe("on")
  })
})
