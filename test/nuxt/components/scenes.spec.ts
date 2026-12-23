import { describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { CalendarPreviewCard, SceneFoot } from "#components"
import { WORLD_SCENES } from "@@/models/World"
import { calendar } from "../fixtures"

describe("SceneFoot", () => {
  it("draws each landscape, hidden from screen readers", async () => {
    const drawings = new Set<string>()
    for (const scene of WORLD_SCENES) {
      const wrapper = await mountSuspended(SceneFoot, { props: { scene } })

      expect(wrapper.attributes("data-scene")).toBe(scene)
      expect(wrapper.findAll("svg")).toHaveLength(1)
      expect(wrapper.get("svg").attributes("aria-hidden")).toBe("true")
      drawings.add(wrapper.get("svg").element.innerHTML)
    }
    expect(drawings.size).toBe(WORLD_SCENES.length)
  })

  it("draws the pines when no landscape is given", async () => {
    const wrapper = await mountSuspended(SceneFoot)
    expect(wrapper.attributes("data-scene")).toBe("pines")
  })
})

describe("calendar card", () => {
  it("has a landscape only when it is given one", async () => {
    const plain = await mountSuspended(CalendarPreviewCard, { props: { calendar: calendar() } })
    expect(plain.find("[data-scene]").exists()).toBe(false)

    const drawn = await mountSuspended(CalendarPreviewCard, {
      props: { calendar: calendar(), scene: "tide" }
    })
    expect(drawn.get("[data-scene]").attributes("data-scene")).toBe("tide")
  })
})
