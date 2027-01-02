import { h } from "vue"
import { describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { ListSection } from "#components"

describe("list section", () => {
  it("puts the action before the list, and the hint under the title", async () => {
    const section = await mountSuspended(ListSection, {
      props: { title: "Calendars" },
      slots: {
        action: () => h("button", "Add a calendar"),
        hint: () => "The main one is listed first.",
        default: () => h("ul", [h("li", "Lunar")])
      }
    })

    expect(section.get("h2").text()).toBe("Calendars")
    expect(section.text()).toMatch(/Calendars.*Add a calendar.*listed first.*Lunar/s)
    expect(section.findAll("a")).toHaveLength(0)
  })

  it("links to the whole list beside the title or under the list, one at a time", async () => {
    const section = await mountSuspended(ListSection, {
      props: {
        title: "Characters",
        all: { to: "/my/worlds/1/characters", label: "See all 12 characters" }
      }
    })

    const beside = section.get('[data-testid="list-section-all"]')
    const below = section.get('[data-testid="list-section-all-below"]')
    for (const link of [beside, below]) {
      expect(link.attributes("href")).toBe("/my/worlds/1/characters")
      expect(link.text()).toBe("See all 12 characters")
    }
    expect(beside.classes()).toContain("@max-xl:hidden")
    expect(below.classes()).toContain("@xl:hidden")
  })

  it("has no room for an action or a hint it was not given", async () => {
    const section = await mountSuspended(ListSection, { props: { title: "Maps" } })

    expect(section.findAll("p")).toHaveLength(0)
    expect(section.findAll("button")).toHaveLength(0)
  })
})
