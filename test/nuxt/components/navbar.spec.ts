import { describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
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

    const links = wrapper.findAll("nav:not([aria-label]) a")
    expect(links.map((link) => link.attributes("aria-current"))).toEqual([
      undefined,
      "page",
      undefined
    ])
    expect(links[1]!.classes()).toContain("aria-[current=page]:underline")
  })

  it("puts the language menu between the theme toggle and the dashboard button", async () => {
    const wrapper = await mountSuspended(Navbar, { route: "/about" })
    await flushPromises()

    const buttons = wrapper.findAll("header > div:first-child button")
    expect(buttons.map((button) => button.attributes("data-testid") ?? button.text())).toEqual([
      "theme-toggle",
      "language-menu",
      "Log in",
      "navbar-menu-button"
    ])
  })

  it("opens and closes the phone menu from the burger, which names what it does", async () => {
    const wrapper = await mountSuspended(Navbar, { route: "/about" })
    const button = wrapper.get('[data-testid="navbar-menu-button"]')
    const panel = wrapper.get('[data-testid="navbar-menu"]')

    expect(button.attributes("aria-expanded")).toBe("false")
    expect(button.attributes("aria-label")).toBe("Open the menu")
    expect(button.attributes("aria-controls")).toBe(panel.attributes("id"))
    expect(panel.attributes("style")).toContain("display: none")

    await button.trigger("click")
    expect(button.attributes("aria-expanded")).toBe("true")
    expect(button.attributes("aria-label")).toBe("Close the menu")
    expect(wrapper.emitted("update:open")).toEqual([[true]])

    await button.trigger("click")
    expect(wrapper.emitted("update:open")).toEqual([[true], [false]])
  })

  it("lists the public links and the dashboard button in the menu", async () => {
    const wrapper = await mountSuspended(Navbar, { route: "/explore", props: { open: true } })
    const menu = wrapper.get('[data-testid="navbar-menu"] nav')

    expect(menu.attributes("aria-label")).toBe("Menu")
    const links = menu.findAll("li a")
    expect(links.map((link) => link.text())).toEqual(["Home", "Explore", "About"])
    expect(links[1]!.attributes("aria-current")).toBe("page")
    expect(links[1]!.classes()).toContain("font-display")
    expect(menu.find("button").text()).toBe("Log in")
  })

  it("closes the menu on Escape", async () => {
    const wrapper = await mountSuspended(Navbar, { route: "/about", props: { open: true } })

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))

    expect(wrapper.emitted("update:open")).toEqual([[false]])
  })
})
