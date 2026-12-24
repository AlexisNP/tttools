import { describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { AgesRuler } from "#components"

const props = {
  eras: [{ label: "Founding of Vel, 612" }, { label: "The Long Winter, 890" }],
  today: "Today, 1452",
  caption: "From the founding of Vel in 612 to today, 1452"
}

describe("AgesRuler", () => {
  it("draws 24 ticks, a longer one every 6, hidden from screen readers", async () => {
    const wrapper = await mountSuspended(AgesRuler, { props })

    const ticks = wrapper.get('[data-testid="ages-ruler-ticks"]')
    expect(ticks.attributes("aria-hidden")).toBe("true")
    const long = ticks.findAll("span").map((tick) => tick.classes().includes("h-2"))
    expect(long).toHaveLength(24)
    expect(long.flatMap((isLong, index) => (isLong ? [index] : []))).toEqual([0, 6, 12, 18])
  })

  it("lists the eras, then today as the current date", async () => {
    const wrapper = await mountSuspended(AgesRuler, { props })

    const items = wrapper.findAll("li")
    expect(items.map((item) => item.text())).toEqual([
      "Founding of Vel, 612",
      "The Long Winter, 890",
      "Today, 1452"
    ])
    expect(items.map((item) => item.attributes("aria-current"))).toEqual([
      undefined,
      undefined,
      "date"
    ])
    expect(wrapper.get("figcaption").text()).toBe(props.caption)
  })
})
