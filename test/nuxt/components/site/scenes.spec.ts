import { describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import {
  CalendarPreviewCard,
  SceneBand,
  SceneDivider,
  SceneFoot,
  WorldPreviewCard
} from "#components"
import { WORLD_SCENES, type WorldScene } from "@@/models/World"
import { calendar } from "../../fixtures"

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

describe("SceneBand", () => {
  it("shows its text, with a drawing of its own hidden from screen readers", async () => {
    const drawings = new Set<string>()
    for (const drawing of ["explore", ...WORLD_SCENES] as const) {
      const nb = drawing === "explore" ? 2 : 1
      const wrapper = await mountSuspended(SceneBand, {
        props: { drawing },
        slots: { default: () => "The Shattered Coast" }
      })

      expect(wrapper.get(`[data-testid="scene-band-${drawing}"]`).text()).toBe(
        "The Shattered Coast"
      )
      expect(wrapper.findAll('svg[aria-hidden="true"]')).toHaveLength(nb)
      expect(wrapper.findAll("svg")).toHaveLength(nb)
      drawings.add(wrapper.get("svg").element.innerHTML)
    }
    expect(drawings.size).toBe(WORLD_SCENES.length + 1)
  })
})

describe("SceneDivider", () => {
  it("is hidden from screen readers", async () => {
    for (const drawing of ["moons", "ridge"] as const) {
      const wrapper = await mountSuspended(SceneDivider, { props: { drawing } })

      expect(wrapper.attributes("aria-hidden")).toBe("true")
      expect(wrapper.findAll("svg")).toHaveLength(1)
    }
  })
})

describe("world card", () => {
  it("has its world's landscape, the pines by default", async () => {
    const card = async (scene?: WorldScene) => {
      const wrapper = await mountSuspended(WorldPreviewCard, {
        props: { world: { id: 1, name: "Léïm", scene } }
      })
      return wrapper.get("[data-scene]").attributes("data-scene")
    }
    expect(await card("dunes")).toBe("dunes")
    expect(await card()).toBe("pines")
  })
})
