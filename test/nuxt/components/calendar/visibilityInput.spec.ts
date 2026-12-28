import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { nextTick } from "vue"
import { CalendarInputVisibility, InputContentState } from "#components"
import type { ContentState } from "@@/models/Entity"

let mounted: { unmount(): void } | undefined

afterEach(() => {
  mounted?.unmount()
  document.body.innerHTML = ""
})

const byTestId = (id: string) => document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const help = () => byTestId("content-state-help")!
const exploreSwitch = () => byTestId("calendar-list-on-explore")

async function mountCalendar(state: ContentState, listOnExplore = false) {
  const values = reactive({ state, listOnExplore })
  mounted = await mountSuspended(
    defineComponent({
      setup: () => () =>
        h(CalendarInputVisibility, {
          id: "visibility",
          state: values.state,
          "onUpdate:state": (value: ContentState) => (values.state = value),
          listOnExplore: values.listOnExplore,
          "onUpdate:listOnExplore": (value: boolean) => (values.listOnExplore = value)
        })
    }),
    { attachTo: document.body }
  )
  return values
}

describe("calendar visibility input", () => {
  it("says who can see the calendar, and describes the select with it", async () => {
    const values = await mountCalendar("draft")
    const select = document.getElementById("visibility")!

    expect(select.textContent).toContain("Private")
    expect(help().textContent).toBe("Only you can see this calendar.")
    expect(select.getAttribute("aria-describedby")).toBe(help().id)
    expect(document.querySelector('label[for="visibility"]')!.textContent!.trim()).toBe(
      "Visibility"
    )

    values.state = "published"
    await nextTick()
    expect(help().textContent).toContain("Anyone with the link can open it")
    values.state = "archived"
    await nextTick()
    expect(help().textContent).toBe("Only you can see this archived calendar.")
  })

  it("offers Explore to public calendars only, and keeps the choice of one made private", async () => {
    const values = await mountCalendar("draft")
    expect(exploreSwitch()).toBeNull()

    values.state = "published"
    await nextTick()
    expect(exploreSwitch()!.getAttribute("aria-checked")).toBe("false")
    exploreSwitch()!.click()
    await nextTick()
    expect(values.listOnExplore).toBe(true)

    values.state = "draft"
    await nextTick()
    expect(exploreSwitch()).toBeNull()
    expect(values.listOnExplore).toBe(true)

    values.state = "published"
    await nextTick()
    expect(exploreSwitch()!.getAttribute("aria-checked")).toBe("true")
  })

  it("names the switch", async () => {
    await mountCalendar("published")
    const label = document.querySelector(`label[for="${exploreSwitch()!.id}"]`)!
    expect(label.textContent).toContain("List on Explore")
  })
})

describe("world visibility input", () => {
  it("speaks of the world and its calendars", async () => {
    mounted = await mountSuspended(InputContentState, {
      props: { id: "world", kind: "world", modelValue: "draft" },
      attachTo: document.body
    })
    expect(help().textContent).toBe(
      "Only you can see this world, its calendars and its characters, public ones included."
    )
  })
})
