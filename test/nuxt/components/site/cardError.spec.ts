import { describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { CardError, CountBadge } from "#components"

describe("CardError", () => {
  it("says what happened when it is given nothing to say", async () => {
    const wrapper = await mountSuspended(CardError)

    expect(wrapper.text()).toContain("An error occurred")
    expect(wrapper.text()).toContain("This could not be loaded. Reload the page to try again.")
    expect(wrapper.get('[data-testid="card-error"]').classes()).toContain("border-destructive")
  })

  it("takes the title and message it is given", async () => {
    const wrapper = await mountSuspended(CardError, {
      slots: { title: () => "No calendars", content: () => "We couldn't fetch your calendars…" }
    })

    expect(wrapper.text()).toContain("No calendars")
    expect(wrapper.text()).not.toContain("Reload the page")
  })
})

describe("CountBadge", () => {
  it("shows the count, hidden from screen readers (the button's name says it)", async () => {
    const wrapper = await mountSuspended(CountBadge, { props: { count: 12 } })

    expect(wrapper.text()).toBe("12")
    expect(wrapper.attributes("aria-hidden")).toBe("true")
  })
})
