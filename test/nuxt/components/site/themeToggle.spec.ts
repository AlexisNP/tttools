import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { ThemeToggle } from "#components"

describe("ThemeToggle", () => {
  afterEach(() => {
    useColorMode().preference = "system"
  })

  it("cycles the app's theme from dark to light to system", async () => {
    const colorMode = useColorMode()
    colorMode.preference = "dark"
    const wrapper = await mountSuspended(ThemeToggle)
    const button = wrapper.get('[data-testid="theme-toggle"]')

    expect(button.attributes("aria-label")).toBe("Appearance: Dark")

    const seen = []
    for (let i = 0; i < 3; i++) {
      await button.trigger("click")
      seen.push(colorMode.preference)
    }
    expect(seen).toEqual(["light", "system", "dark"])
    expect(button.attributes("aria-label")).toBe("Appearance: Dark")
  })

  it("leaves the app's theme alone when bound to a value", async () => {
    const colorMode = useColorMode()
    colorMode.preference = "light"
    const wrapper = await mountSuspended(ThemeToggle, { props: { modelValue: "system" } })

    expect(wrapper.get("button").attributes("aria-label")).toBe("Appearance: System")
    await wrapper.get("button").trigger("click")

    expect(wrapper.emitted("update:modelValue")).toEqual([["dark"]])
    expect(colorMode.preference).toBe("light")
  })
})
