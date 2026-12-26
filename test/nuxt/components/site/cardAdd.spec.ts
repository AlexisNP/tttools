import { describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { CardAdd } from "#components"

describe("add card", () => {
  it("names its full-card button after its title, and says when it is clicked", async () => {
    const card = await mountSuspended(CardAdd, { props: { label: "Add a world" } })

    expect(card.text()).toContain("Add a world")
    const button = card.get("button")
    expect(button.attributes("aria-label")).toBe("Add a world")

    await button.trigger("click")
    expect(card.emitted("on-click")).toHaveLength(1)
  })
})
