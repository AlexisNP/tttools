import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, readBody } from "h3"
import { CalendarEventsList } from "#components"
import { useToast } from "~/components/ui/toast"
import type { Calendar } from "@@/models/CalendarConfig"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { calendar, categories, events } from "../../fixtures"
import { allByTestId, byTestId, text } from "../../helpers"

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined
const received: unknown[] = []

function answer(handler: () => unknown = () => ({ updated: 1 })) {
  registerEndpoint("/api/calendars/42/events", {
    method: "PATCH",
    handler: async (event) => {
      received.push(await readBody(event))
      return handler()
    }
  })
}

function answerReload(saved: CalendarEvent[]) {
  const loaded = vi.fn(() => ({ data: calendar({ events: saved }) }))
  registerEndpoint("/api/calendars/query", loaded)
  return loaded
}

async function mountList(overrides: Partial<Calendar> = {}) {
  const store = useCalendar()
  store.setActiveCalendar(calendar(overrides))
  store.setGuestPreview(false)
  mounted = await mountSuspended(CalendarEventsList, { attachTo: document.body })
  return store
}

const row = (title: string) =>
  allByTestId("event-row").find((element) => text(element).includes(title))!
const checkbox = (title: string) =>
  row(title).querySelector<HTMLElement>('[data-testid="event-row-select"]')!
const selected = () =>
  allByTestId("event-row")
    .filter((element) => element.querySelector('[aria-checked="true"]'))
    .map((element) => text(element.querySelector(".font-medium")))
const selectAllState = () => byTestId("events-select-all")!.getAttribute("aria-checked")
const option = (name: string) =>
  allByTestId("event-category-option").find((element) => text(element).startsWith(name))!
const box = (name: string) => option(name).querySelector<HTMLElement>('[role="checkbox"]')!
const states = () =>
  allByTestId("event-category-option").map((element) => [
    text(element),
    element.querySelector('[role="checkbox"]')!.getAttribute("aria-checked")
  ])
const isSaveDisabled = () => byTestId<HTMLButtonElement>("bulk-save")!.disabled

async function click(element: HTMLElement | null) {
  element!.click()
  await flushPromises()
}

async function type(testId: string, value: string) {
  const input = byTestId<HTMLInputElement>(testId)!
  input.value = value
  input.dispatchEvent(new Event("input"))
  await flushPromises()
}

async function choose(testId: string, option: string) {
  byTestId(testId)!.dispatchEvent(
    new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" })
  )
  await flushPromises()
  const item = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (element) => text(element) === option
  )!
  item.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerType: "mouse" }))
  await flushPromises()
}

async function openDialog(...titles: string[]) {
  for (const title of titles) await click(checkbox(title))
  await click(byTestId("events-bulk-edit"))
}

async function save() {
  const calls = received.length
  await click(byTestId("bulk-save"))
  await vi.waitFor(() => expect(received.length).toBeGreaterThan(calls))
  await vi.waitFor(() => expect(useCalendar().isUpdatingEvent).toBe(false))
  await flushPromises()
}

beforeEach(() => {
  received.length = 0
  answer()
})

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  useToast().toasts.value.splice(0)
})

describe("selecting events", () => {
  it("selects one event, then all of them, then none", async () => {
    await mountList()
    expect(checkbox("Harvest").getAttribute("aria-label")).toBe("Select Harvest")
    expect(selectAllState()).toBe("false")
    expect(byTestId("events-bulk-bar")).toBeNull()

    await click(checkbox("Harvest"))
    expect(selected()).toEqual(["Harvest"])
    expect(selectAllState()).toBe("mixed")
    expect(text(byTestId("events-selected"))).toBe("1 event selected")
    const editTexts = [...byTestId("events-bulk-edit")!.querySelectorAll("span")]
    expect(editTexts.map((element) => text(element))).toEqual(["Edit", "Edit 1 event"])

    await click(byTestId("events-select-all"))
    expect(selected()).toHaveLength(5)
    expect(selectAllState()).toBe("true")
    expect(text(byTestId("events-selected"))).toBe("5 events selected")

    await click(checkbox("Founding"))
    expect(selectAllState()).toBe("mixed")
    await click(checkbox("Founding"))
    await click(byTestId("events-select-all"))
    expect(selected()).toEqual([])
    expect(byTestId("events-bulk-bar")).toBeNull()
  })

  it("does not open the event it selects", async () => {
    await mountList()

    await click(checkbox("Harvest"))

    expect(
      row("Harvest")
        .querySelector('[data-testid="event-row-toggle"]')!
        .getAttribute("aria-expanded")
    ).toBe("false")
  })

  it("keeps the selection when the order changes, and clears it on request", async () => {
    await mountList()
    await click(checkbox("Harvest"))
    await click(checkbox("Founding"))

    await click(byTestId("events-order-date"))
    expect(selected()).toEqual(["Founding", "Harvest"])

    await click(byTestId("events-clear-selection"))
    expect(selected()).toEqual([])
    expect(document.activeElement).toBe(byTestId("events-select-all"))
  })

  it("counts only the events the filters list", async () => {
    await mountList()
    await click(checkbox("Harvest"))
    await click(checkbox("Founding"))

    await type("events-search", "harvest")
    expect(text(byTestId("events-selected"))).toBe("1 event selected")
    expect(selectAllState()).toBe("true")

    await type("events-search", "nothing like it")
    expect(byTestId("events-bulk-bar")).toBeNull()
    expect(byTestId<HTMLButtonElement>("events-select-all")!.disabled).toBe(true)
  })

  it("selects every event listed, on all pages", async () => {
    await mountList({
      events: Array.from({ length: 60 }, (_, index) => ({
        id: index + 1,
        title: `Event ${index + 1}`,
        startDate: { day: 1, month: 0, year: index + 1 }
      }))
    })

    await click(byTestId("events-select-all"))

    expect(text(byTestId("events-selected"))).toBe("60 events selected")
  })

  it("drops a deleted event, and tells the page when nothing is selected any more", async () => {
    const store = await mountList()
    const selecting = () => mounted!.emitted("selecting")!.at(-1)
    expect(selecting()).toEqual([false])
    await click(checkbox("Harvest"))
    expect(selecting()).toEqual([true])

    store.baseEvents = store.baseEvents.filter(({ title }) => title !== "Harvest")
    await flushPromises()

    expect(byTestId("events-bulk-bar")).toBeNull()
    expect(selecting()).toEqual([false])
  })
})

describe("editing several events", () => {
  it("opens with every field left as is, which cannot be saved", async () => {
    await mountList()
    await openDialog("Harvest", "Founding")

    const dialog = document.querySelector('[role="dialog"]')
    expect(text(dialog!.querySelector("h2"))).toBe("Edit 2 events")
    expect(states()).toEqual([
      ["Commerce", "false"],
      ["Fête1 of 2", "mixed"],
      ["Mort", "false"]
    ])
    expect(byTestId("bulk-visibility-keep")!.dataset.state).toBe("on")
    expect(byTestId("bulk-place-keep")!.dataset.state).toBe("on")
    expect(isSaveDisabled()).toBe(true)

    await click(byTestId("bulk-visibility-keep"))
    expect(byTestId("bulk-visibility-keep")!.dataset.state).toBe("on")
  })

  it("adds a category to them all, sending nothing else, then shows what was saved", async () => {
    const [feast, trade] = [categories()[1]!, categories()[2]!]
    const loaded = answerReload(
      events().map((event) => {
        if (event.id === 1) return { ...event, category: trade }
        return event.id === 3 ? { ...event, category: feast, secondaryCategories: [trade] } : event
      })
    )
    const store = await mountList()
    await openDialog("Harvest", "Founding")

    await click(box("Commerce"))
    expect(states()[0]).toEqual(["Commerce", "true"])
    await save()

    expect(received).toEqual([{ ids: [1, 3], changes: { addCategoryIds: [3] } }])
    expect(loaded).toHaveBeenCalledOnce()
    expect(store.baseEvents.find(({ id }) => id === 3)?.secondaryCategories).toEqual([trade])
    expect(
      allByTestId("event-row").filter((element) => text(element).includes("Harvest"))
    ).toHaveLength(2)
    await vi.waitFor(() => expect(byTestId("events-bulk-form")).toBeNull())
    expect(selected()).toEqual([])
    expect(useToast().toasts.value[0]).toMatchObject({
      title: "2 events were updated.",
      variant: "success"
    })
    expect(document.activeElement).toBe(byTestId("events-select-all"))
  })

  it("adds one category and removes another in one save, with the other fields", async () => {
    answerReload(events())
    await mountList()
    await openDialog("Harvest")
    await click(box("Commerce"))
    await click(box("Fête"))
    await click(byTestId("bulk-visibility-hidden"))
    await save()

    expect(received).toEqual([
      { ids: [3], changes: { addCategoryIds: [3], removeCategoryIds: [2], hidden: true } }
    ])
  })

  it("counts an event's other categories, and goes back to the dash, which changes nothing", async () => {
    const [harvest, , founding] = events()
    const trade = categories()[2]!
    await mountList({ events: [{ ...harvest!, secondaryCategories: [trade] }, founding!] })
    await openDialog("Harvest", "Founding")
    expect(states()[0]).toEqual(["Commerce1 of 2", "mixed"])

    const seen: (string | null)[] = []
    for (let press = 0; press < 3; press++) {
      await click(box("Commerce"))
      seen.push(box("Commerce").getAttribute("aria-checked"))
    }
    expect(seen).toEqual(["true", "false", "mixed"])
    expect(isSaveDisabled()).toBe(true)
  })

  it("does not save more than 10 categories for an event", async () => {
    const many = Array.from({ length: 11 }, (_, id) => ({ id: id + 1, name: `group ${id}` }))
    const [harvest, , founding] = events()
    const [, main, ...others] = many
    answerReload(events())
    await mountList({
      categories: many,
      events: [
        { ...harvest!, category: main, secondaryCategories: others },
        { ...founding!, category: null }
      ]
    })
    await click(byTestId("events-select-all"))
    await click(byTestId("events-bulk-edit"))
    await click(box("Group 0"))
    expect(text(byTestId("bulk-too-many-categories"))).toBe(
      "Error: An event has at most 10 categories."
    )
    expect(isSaveDisabled()).toBe(true)

    await click(box("Group 5"))
    await click(box("Group 5"))
    expect(byTestId("bulk-too-many-categories")).toBeNull()
    await save()
    expect(received).toEqual([
      { ids: [1, 3], changes: { addCategoryIds: [1], removeCategoryIds: [6] } }
    ])
  })

  it("has no categories to change in a calendar without any", async () => {
    await mountList({ categories: [], events: [{ ...events()[2]!, category: null }] })
    await openDialog("Founding")
    expect(byTestId("bulk-categories")).toBeNull()
    expect(byTestId("bulk-visibility")).not.toBeNull()
  })

  it("focuses the search when the saved events leave the filters", async () => {
    await mountList()
    await choose("events-visibility", "Hidden")
    await openDialog("Ancient times")
    await click(byTestId("bulk-visibility-public"))
    await save()

    await vi.waitFor(() => expect(byTestId("events-no-match")).not.toBeNull())
    expect(document.activeElement).toBe(byTestId("events-search"))
  })

  it("hides the events, sending nothing else", async () => {
    await mountList()
    await openDialog("Founding")

    await click(byTestId("bulk-visibility-hidden"))
    await save()

    expect(received).toEqual([{ ids: [1], changes: { hidden: true } }])
    expect(row("Founding").querySelector('[data-testid="event-row-hidden"]')).not.toBeNull()
  })

  it("changes the place, once one is written", async () => {
    await mountList()
    await openDialog("Founding")
    expect(byTestId("bulk-new-place")).toBeNull()

    await click(byTestId("bulk-place-change"))
    expect(isSaveDisabled()).toBe(true)
    await type("bulk-new-place", "   ")
    expect(isSaveDisabled()).toBe(true)
    await type("bulk-new-place", " Low Harbour ")
    expect(byTestId("bulk-places")).toBeNull()
    await save()

    expect(received).toEqual([{ ids: [1], changes: { location: "Low Harbour" } }])
  })

  it("says how many places are replaced or removed", async () => {
    const [harvest, future, founding] = events()
    await mountList({
      events: [{ ...harvest!, location: "Ford" }, { ...future!, location: "Quay" }, founding!]
    })
    await click(byTestId("events-select-all"))
    await click(byTestId("events-bulk-edit"))
    expect(byTestId("bulk-places")).toBeNull()

    await click(byTestId("bulk-place-change"))
    expect(text(byTestId("bulk-places"))).toBe(
      "2 of these events already have a place. It will be replaced."
    )
    await click(byTestId("bulk-place-remove"))
    expect(text(byTestId("bulk-places"))).toBe("2 events will lose their place.")
    await save()

    expect(received).toEqual([{ ids: [1, 3, 5], changes: { location: null } }])
  })

  it("says how many events stay hidden by a category once saved", async () => {
    const secrets = { id: 9, name: "secrets", hidden: true }
    const [harvest, , founding] = events()
    await mountList({
      categories: [secrets, { id: 2, name: "fête", color: "lime" }],
      events: [{ ...harvest!, category: secrets }, founding!]
    })
    await click(byTestId("events-select-all"))
    await click(byTestId("events-bulk-edit"))
    expect(byTestId("bulk-stays-hidden")).toBeNull()

    await click(byTestId("bulk-visibility-public"))
    expect(text(byTestId("bulk-stays-hidden"))).toBe(
      "1 event will stay hidden, because one of its categories is hidden."
    )
    await click(box("Secrets"))
    expect(text(byTestId("bulk-stays-hidden"))).toContain("2 events will stay hidden")
    await click(box("Secrets"))
    expect(byTestId("bulk-stays-hidden")).toBeNull()
  })

  it("leaves out the events on which the private category is hidden", async () => {
    const secrets = { id: 9, name: "secrets", hidden: true }
    const [harvest, , founding] = events()
    await mountList({
      categories: [secrets],
      events: [
        { ...harvest!, category: null, secondaryCategories: [{ ...secrets, secret: true }] },
        founding!
      ]
    })
    await click(byTestId("events-select-all"))
    await click(byTestId("events-bulk-edit"))
    await click(byTestId("bulk-visibility-public"))
    expect(byTestId("bulk-stays-hidden")).toBeNull()

    await click(box("Secrets"))
    expect(text(byTestId("bulk-stays-hidden"))).toBe(
      "1 event will stay hidden, because one of its categories is hidden."
    )
  })

  describe("moving their dates", () => {
    const preview = () =>
      [...byTestId("bulk-dates-preview")!.querySelectorAll("dt, dd")].map((element) =>
        text(element)
      )
    const stuck = () =>
      [...byTestId("bulk-cannot-move-list")!.querySelectorAll(".event-button")].map((element) =>
        text(element)
      )

    it("shows the first and the last event's dates, then saves", async () => {
      const store = await mountList()
      await openDialog("Harvest", "Founding", "Far future")
      expect(byTestId("bulk-shift-amount")).toBeNull()

      await click(byTestId("bulk-dates-later"))
      expect(preview()).toEqual([
        "First event: Founding",
        "1 Primo 5 becomes 2 Primo 5",
        "Last event: Far future",
        "3 Tertio 7 becomes 4 Tertio 7"
      ])
      await type("bulk-shift-amount", "2")
      await choose("bulk-shift-unit", "years")
      await click(byTestId("bulk-dates-earlier"))
      expect(preview()[1]).toBe("1 Primo 5 becomes 1 Primo 3")
      expect(byTestId("bulk-fitted")).toBeNull()
      await save()

      expect(received).toEqual([
        { ids: [1, 3, 5], changes: { shift: { amount: -2, unit: "years" } } }
      ])
      expect(store.baseEvents.find(({ id }) => id === 3)?.startDate.year).toBe(3)
      expect(store.baseEvents.find(({ id }) => id === 2)?.startDate.year).toBe(5)
    })

    it("names a lone event without calling it the first", async () => {
      await mountList()
      await openDialog("Harvest")
      await click(byTestId("bulk-dates-later"))

      expect(preview()).toEqual(["Harvest", "10 Secundo 5 becomes 11 Secundo 5"])
    })

    it("offers weeks only in a calendar that has them", async () => {
      await mountList({ weekdays: ["Un", "Deux", "Trois"] })
      await openDialog("Harvest")
      await click(byTestId("bulk-dates-later"))
      await choose("bulk-shift-unit", "week")
      expect(preview()[1]).toBe("10 Secundo 5 becomes 13 Secundo 5")
      await click(byTestId("bulk-cancel"))
      mounted!.unmount()

      await mountList()
      await openDialog("Harvest")
      await click(byTestId("bulk-dates-later"))
      expect(text(byTestId("bulk-shift-unit"))).toBe("day")
      await expect(choose("bulk-shift-unit", "week")).rejects.toThrow()
    })

    it("needs a whole amount from 1", async () => {
      await mountList()
      await openDialog("Harvest")
      await click(byTestId("bulk-visibility-hidden"))
      await click(byTestId("bulk-dates-later"))
      expect(isSaveDisabled()).toBe(false)

      await type("bulk-shift-amount", "0")
      expect(text(byTestId("bulk-shift-error"))).toBe("Error: A whole number from 1 to 1,000,000.")
      expect(byTestId("bulk-dates-preview")).toBeNull()
      expect(isSaveDisabled()).toBe(true)
      await type("bulk-shift-amount", "")
      expect(byTestId("bulk-shift-error")).toBeNull()
      expect(isSaveDisabled()).toBe(true)

      await click(byTestId("bulk-dates-keep"))
      expect(isSaveDisabled()).toBe(false)
    })

    it("says how many events go to the nearest day", async () => {
      const [harvest, , founding] = events()
      await mountList({
        events: [{ ...founding!, startDate: { day: 30, month: 0, year: 5 } }, harvest!]
      })
      await click(byTestId("events-select-all"))
      await click(byTestId("events-bulk-edit"))
      await click(byTestId("bulk-dates-later"))
      await choose("bulk-shift-unit", "month")

      expect(preview()[1]).toBe("30 Primo 5 becomes 28 Secundo 5")
      expect(text(byTestId("bulk-fitted"))).toBe(
        "1 event falls on a day that does not exist there. It will go to the nearest day."
      )
      expect(isSaveDisabled()).toBe(false)
    })

    it("shows the events that cannot be moved, and saves nothing", async () => {
      const broken = Array.from({ length: 7 }, (_, index) => ({
        id: 100 + index,
        title: `Broken ${index + 1}`,
        startDate: { day: 25, month: 1, year: 5 },
        endDate: { day: 3, month: 0, year: 5 }
      }))
      await mountList({ events: [...events(), ...broken] })
      await openDialog("Harvest", "Broken 1")
      await click(byTestId("bulk-dates-later"))

      expect(text(byTestId("bulk-cannot-move"))).toBe(
        "This event cannot be moved there. Uncheck it, or fix its dates:"
      )
      expect(stuck()).toEqual(["Broken 1"])
      expect(byTestId("bulk-dates-preview")).toBeNull()
      expect(isSaveDisabled()).toBe(true)

      await click(byTestId("bulk-dates-keep"))
      await click(byTestId("bulk-visibility-hidden"))
      expect(isSaveDisabled()).toBe(false)
      await click(byTestId("bulk-cancel"))

      await click(byTestId("events-select-all"))
      await click(byTestId("events-bulk-edit"))
      await click(byTestId("bulk-dates-later"))
      expect(text(byTestId("bulk-cannot-move"))).toContain("These events cannot be moved there.")
      expect(stuck()).toHaveLength(5)
      expect(text(byTestId("bulk-cannot-move-others"))).toBe("and 2 others")
    })
  })

  it("forgets the changes of a dialog that was cancelled, keeping the selection", async () => {
    await mountList()
    await openDialog("Founding")
    await click(byTestId("bulk-visibility-hidden"))
    await click(byTestId("bulk-cancel"))
    await vi.waitFor(() => expect(byTestId("events-bulk-form")).toBeNull())
    expect(selected()).toEqual(["Founding"])

    await click(byTestId("events-bulk-edit"))
    expect(byTestId("bulk-visibility-keep")!.dataset.state).toBe("on")
    expect(received).toEqual([])
  })

  it("keeps the dialog and the selection when the save fails", async () => {
    answer(() => {
      throw createError({ statusCode: 500 })
    })
    await mountList()
    await openDialog("Founding")
    await click(byTestId("bulk-visibility-hidden"))
    await save()

    await vi.waitFor(() => expect(useToast().toasts.value).toHaveLength(1))
    expect(useToast().toasts.value[0]).toMatchObject({
      title: "No event was changed. Reload the page and try again.",
      variant: "destructive"
    })
    expect(byTestId("bulk-visibility-hidden")!.dataset.state).toBe("on")
    expect(isSaveDisabled()).toBe(false)
    expect(selected()).toEqual(["Founding"])
  })

  it("tells a banned account why nothing was saved", async () => {
    answer(() => {
      throw createError({
        statusCode: 403,
        data: { errors: [{ path: [], code: "account_banned", message: "Refusé" }] }
      })
    })
    await mountList()
    await openDialog("Founding")
    await click(byTestId("bulk-visibility-hidden"))
    await save()

    await vi.waitFor(() => expect(useToast().toasts.value).toHaveLength(1))
    expect(useToast().toasts.value[0]).toMatchObject({ title: "Not saved" })
    expect(selected()).toEqual(["Founding"])
  })
})

describe("deleting several events", () => {
  const repeat = { every: 1, unit: "year" as const }

  function answerDelete(handler: () => unknown = () => ({ deleted: 1 })) {
    registerEndpoint("/api/calendars/42/events", {
      method: "DELETE",
      handler: async (event) => {
        received.push(await readBody(event))
        return handler()
      }
    })
  }

  const many = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
      id: index + 1,
      title: `Event ${index + 1}`,
      startDate: { day: 1, month: 0, year: index + 1 }
    }))
  const dialog = () => document.querySelector('[role="alertdialog"]')
  const tiles = () =>
    [...byTestId("events-delete-list")!.querySelectorAll(".event-button")].map((element) =>
      text(element)
    )

  async function openDelete() {
    await click(byTestId("events-bulk-delete"))
    await vi.waitFor(() => expect(dialog()).not.toBeNull())
  }

  async function confirm() {
    const calls = received.length
    await click(byTestId("events-delete-confirm"))
    await vi.waitFor(() => expect(received.length).toBeGreaterThan(calls))
    await vi.waitFor(() => expect(useCalendar().isDeletingEvent).toBe(false))
    await flushPromises()
  }

  beforeEach(() => answerDelete())

  it("names the events, which cannot be opened from there", async () => {
    await mountList()
    await click(checkbox("Harvest"))
    await click(checkbox("Ancient times"))
    await openDelete()

    expect(text(dialog()!.querySelector("h2"))).toBe("Delete 2 events")
    expect(text(byTestId("events-delete-confirm"))).toBe("Delete 2 events")
    expect(tiles()).toEqual(["Ancient times", "Harvest"])
    expect(byTestId("events-delete-list")!.querySelector("button")).toBeNull()
    expect(byTestId("events-delete-list")!.querySelector(".is-hidden")).not.toBeNull()
    expect(byTestId("events-delete-others")).toBeNull()
    expect(byTestId("events-delete-repeats")).toBeNull()
  })

  it("shows five events, and counts the others", async () => {
    await mountList({ events: many(12) })
    await click(byTestId("events-select-all"))
    await openDelete()

    expect(tiles()).toEqual(["Event 1", "Event 2", "Event 3", "Event 4", "Event 5"])
    expect(text(byTestId("events-delete-others"))).toBe("and 7 others")
  })

  it("says how many of the events repeat", async () => {
    const [harvest, future, founding] = events()
    await mountList({ events: [{ ...harvest!, repeat }, future!, founding!] })
    await click(checkbox("Harvest"))
    await openDelete()
    expect(text(byTestId("events-delete-repeats"))).toBe(
      "This event repeats. Every occurrence will be deleted."
    )
    await click(byTestId("events-delete-cancel"))

    await click(byTestId("events-select-all"))
    await openDelete()
    expect(text(byTestId("events-delete-repeats"))).toBe(
      "1 of them repeats. Every occurrence will be deleted."
    )
  })

  it("deletes the events, then empties the selection", async () => {
    const store = await mountList()
    await click(checkbox("Harvest"))
    await click(checkbox("Founding"))
    await openDelete()
    await confirm()

    expect(received).toEqual([{ ids: [1, 3] }])
    expect(store.baseEvents.map(({ id }) => id)).toEqual(expect.not.arrayContaining([1, 3]))
    await vi.waitFor(() => expect(dialog()).toBeNull())
    expect(row("Harvest")).toBeUndefined()
    expect(byTestId("events-bulk-bar")).toBeNull()
    expect(useToast().toasts.value[0]).toMatchObject({
      title: "2 events were deleted.",
      variant: "success"
    })
    expect(document.activeElement).toBe(byTestId("events-select-all"))
  })

  it("goes back to a page that exists when the last one empties", async () => {
    await mountList({ events: many(51) })
    await click(
      [...byTestId("events-pagination")!.querySelectorAll<HTMLElement>("button")].find(
        (element) => text(element) === "2"
      )!
    )
    expect(allByTestId("event-row")).toHaveLength(1)
    await click(checkbox("Event 51"))
    await openDelete()
    await confirm()

    await vi.waitFor(() => expect(allByTestId("event-row")).toHaveLength(50))
  })

  it("deletes nothing when it is cancelled, keeping the selection", async () => {
    await mountList()
    await click(checkbox("Harvest"))
    await openDelete()
    await click(byTestId("events-delete-cancel"))

    await vi.waitFor(() => expect(dialog()).toBeNull())
    expect(received).toEqual([])
    expect(selected()).toEqual(["Harvest"])
  })

  it("keeps the dialog, the events and the selection when the deletion fails", async () => {
    answerDelete(() => {
      throw createError({ statusCode: 401 })
    })
    await mountList()
    await click(checkbox("Harvest"))
    await openDelete()
    await confirm()

    expect(text(byTestId("events-delete-error"))).toBe(
      "Error: No event was deleted. Reload the page and try again."
    )
    expect(selected()).toEqual(["Harvest"])
    expect(useToast().toasts.value).toEqual([])

    await click(byTestId("events-delete-cancel"))
    await openDelete()
    expect(byTestId("events-delete-error")).toBeNull()
  })
})
