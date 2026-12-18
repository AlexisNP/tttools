import { describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { Navbar } from "#components"

describe("Navbar", () => {
  it("links the mark home, named for screen readers", async () => {
    const wrapper = await mountSuspended(Navbar, { route: "/about" })

    const mark = wrapper.get('[data-testid="mark"]')
    expect(mark.element.tagName).toBe("A")
    expect(mark.attributes("href")).toBe("/")
    expect(mark.attributes("aria-label")).toBe("TTTools home")
  })

  it("marks the link to the page shown as current", async () => {
    const wrapper = await mountSuspended(Navbar, { route: "/explore" })

    const links = wrapper.findAll("nav a")
    expect(links.map((link) => link.attributes("aria-current"))).toEqual([
      undefined,
      "page",
      undefined
    ])
    expect(links[1]!.classes()).toContain("aria-[current=page]:underline")
  })
})
