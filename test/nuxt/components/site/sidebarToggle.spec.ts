import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { SidebarToggle } from "#components"
import { setWindowWidth } from "../../helpers"

afterEach(() => {
  useUiStore().closeSidebar()
  setWindowWidth(1024)
})

describe("sidebar toggle", () => {
  // Icon-only, on phones: named, and saying whether the sheet it opens is open
  it("is named, and says whether the sidebar is open", async () => {
    setWindowWidth(375)
    const wrapper = await mountSuspended(SidebarToggle)
    const button = wrapper.find("button")

    expect(button.attributes("aria-label")).toBe("Menu")
    expect(button.attributes("aria-expanded")).toBe("false")

    await button.trigger("click")
    expect(button.attributes("aria-expanded")).toBe("true")
    wrapper.unmount()
  })
})
