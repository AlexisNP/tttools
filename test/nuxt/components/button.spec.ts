import { describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { UiButton } from "#components"

describe("UiButton", () => {
  it("renders its slot inside a button", async () => {
    const wrapper = await mountSuspended(UiButton, { slots: { default: () => "Save" } })

    expect(wrapper.element.tagName).toBe("BUTTON")
    expect(wrapper.text()).toBe("Save")
  })

  it("applies the variant classes", async () => {
    const wrapper = await mountSuspended(UiButton, {
      props: { variant: "destructive" },
      slots: { default: () => "Delete" }
    })

    expect(wrapper.classes()).toContain("border-destructive")
  })

  it("renders as its child with as-child", async () => {
    const wrapper = await mountSuspended(UiButton, {
      props: { asChild: true },
      slots: { default: () => h("a", { href: "/explore" }, "Explore") }
    })

    const link = wrapper.find("a")
    expect(wrapper.find("button").exists()).toBe(false)
    expect(link.attributes("href")).toBe("/explore")
    expect(link.classes()).toContain("bg-primary")
  })
})
