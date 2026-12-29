import { describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { NotFound } from "#components"

describe("not found block", () => {
  it.each([
    ["/my", "Go back to worlds", true],
    ["/explore", "Go to Explore", false]
  ] as const)("says what is missing and leads to %s", async (to, label, hasArrow) => {
    const block = await mountSuspended(NotFound, {
      props: { title: "World not found", text: "It was deleted.", to }
    })
    expect(block.get("h1").text()).toBe("World not found")
    expect(block.text()).toContain("It was deleted.")
    const link = block.get("a")
    expect(link.attributes("href")).toBe(to)
    expect(link.text()).toBe(label)
    expect(link.find("svg").exists()).toBe(hasArrow)
    block.unmount()
  })
})
