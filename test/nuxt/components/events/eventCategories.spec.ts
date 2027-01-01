import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { enableAutoUnmount, flushPromises } from "@vue/test-utils"
import { CalendarInputEventCategories } from "#components"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { Category } from "@@/models/Category"
import { calendar } from "../../fixtures"
import { allByTestId, byTestId, text } from "../../helpers"

const [death, feast, trade] = calendar().categories as [Category, Category, Category]
const council: Category = { id: 9, name: "council", color: "violet", hidden: true }
const secret = (category: Category) => ({ ...category, secret: true })

beforeEach(() => {
  useCalendar().setActiveCalendar(calendar({ categories: [death, feast, trade, council] }))
})
afterEach(() => {
  document.body.innerHTML = ""
})
enableAutoUnmount(afterEach)

describe("an event's categories", () => {
  async function mountInput(extra: Partial<CalendarEvent> = {}) {
    const event = reactive<CalendarEvent>({
      title: "Wedding",
      startDate: { day: 1, month: 0, year: 5 },
      ...extra
    })
    await mountSuspended(CalendarInputEventCategories, {
      props: { modelValue: event },
      attachTo: document.body
    })
    return event
  }
  const chosen = () => allByTestId("event-category-chosen").map(text)
  async function click(element: Element | null | undefined) {
    ;(element as HTMLElement).click()
    await flushPromises()
  }
  const eye = (index: number) => click(allByTestId("event-category-secret")[index])
  const remove = (index: number) => click(allByTestId("event-category-remove")[index])
  async function add(name: string) {
    await click(byTestId("event-category-add"))
    await vi.waitFor(() => expect(byTestId("event-category-options")).not.toBeNull())
    await click(
      allByTestId("event-category-option")
        .find((option) => text(option) === name)
        ?.querySelector('[role="checkbox"]')
    )
    await click(byTestId("event-category-add"))
  }

  it("is only an add button without any, and nothing in a calendar without categories", async () => {
    await mountInput()
    expect(byTestId("event-category-add")).not.toBeNull()
    expect(chosen()).toEqual([])
    expect(document.body.textContent).not.toContain("The eye hides a category")

    useCalendar().categories = []
    await nextTick()
    expect(byTestId("event-category-add")).toBeNull()
  })

  it("lists the calendar's categories by name", async () => {
    await mountInput()
    await click(byTestId("event-category-add"))
    await vi.waitFor(() => expect(byTestId("event-category-options")).not.toBeNull())
    expect(allByTestId("event-category-option").map(text)).toEqual([
      "Commerce",
      "Council",
      "Fête",
      "Mort"
    ])
  })

  it("takes its colour from the first category chosen", async () => {
    const event = await mountInput()

    await add("Fête")
    expect(event.category).toEqual(feast)
    expect(byTestId("event-colour")).toBeNull()

    await add("Commerce")
    expect(event.category).toEqual(feast)
    expect(event.secondaryCategories).toEqual([trade])
    expect(text(byTestId("event-colour"))).toBe("Fête")
    expect(chosen()).toEqual(["Commerce", "Fête"])
  })

  it("takes another colour, from the shown categories only", async () => {
    const event = await mountInput({
      category: feast,
      secondaryCategories: [trade, secret(death)]
    })

    byTestId("event-colour")!.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" })
    )
    await flushPromises()
    const options = [...document.querySelectorAll('[role="option"]')]
    expect(options.map(text)).toEqual(["Commerce", "Fête"])
    options[0]!.dispatchEvent(
      new PointerEvent("pointerup", { bubbles: true, pointerType: "mouse" })
    )
    await flushPromises()

    expect(event.category).toEqual(trade)
    expect(event.secondaryCategories).toEqual([feast, secret(death)])
  })

  it("never takes the colour of a hidden category", async () => {
    const event = await mountInput({ category: feast, secondaryCategories: [trade] })

    await eye(1)
    expect(event.category).toEqual(trade)
    expect(event.secondaryCategories).toEqual([secret(feast)])
    expect(byTestId("event-colour")).toBeNull()

    await eye(0)
    expect(event.category).toBeNull()
    expect(event.secondaryCategories).toEqual([secret(trade), secret(feast)])

    await eye(1)
    expect(event.category).toEqual(feast)
    expect(event.secondaryCategories).toEqual([secret(trade)])
  })

  it("removes categories, the next one shown giving the colour", async () => {
    const event = await mountInput({
      category: trade,
      secondaryCategories: [secret(feast), death]
    })

    await remove(0)
    expect(event.category).toEqual(death)
    await remove(0)
    expect(event.secondaryCategories).toEqual([])
    await remove(0)
    expect(event.category).toBeNull()
  })

  it("says which categories make the event private, until their eye is closed", async () => {
    const event = await mountInput({ category: feast, secondaryCategories: [council] })
    const note = () => text(byTestId("event-category-private"))
    expect(note()).toContain(
      "Council is hidden, so only you will see this event. Close its eye to show the event without it."
    )

    event.hidden = true
    await nextTick()
    expect(byTestId("event-category-private")).toBeNull()

    event.hidden = false
    await nextTick()
    await eye(0)
    expect(byTestId("event-category-private")).toBeNull()
    expect(event.secondaryCategories).toEqual([secret(council)])
  })
})
