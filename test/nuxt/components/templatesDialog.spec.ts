import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { readBody } from "h3"
import { CalendarDialogChooseTemplate } from "#components"
import { useToast } from "~/components/ui/toast"

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))
mockNuxtImport("navigateTo", () => navigate)

const mounted: { unmount(): void }[] = []

beforeEach(() => navigate.mockReset())

afterEach(async () => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.innerHTML = ""
  useToast().dismiss()
  await useNuxtApp().$i18n.setLocale("en")
})

async function mountDialog() {
  const wrapper = await mountSuspended(CalendarDialogChooseTemplate, {
    props: { world: { id: 3, name: "Léïm" }, modalState: true },
    attachTo: document.body
  })
  mounted.push(wrapper)
  await flushPromises()
  return wrapper
}

const dialog = () => document.body.querySelector<HTMLElement>('[role="dialog"]')!
const tiles = () => [
  ...dialog().querySelectorAll<HTMLButtonElement>('[data-testid="template-tile"]')
]
const shownIds = () => tiles().map((tile) => tile.dataset.template)
const blank = () => dialog().querySelector<HTMLButtonElement>('[data-testid="template-blank"]')!
const tile = (id: string) => tiles().find((tile) => tile.dataset.template === id)!
const summaryOf = (id: string) =>
  tile(id).querySelector('[data-testid="template-summary"]')!.textContent!.trim()

async function search(query: string) {
  const input = dialog().querySelector<HTMLInputElement>('[data-testid="template-search"]')!
  input.value = query
  input.dispatchEvent(new Event("input"))
  await flushPromises()
}

/** Answers creations with `answer`, and keeps the bodies received */
function createEndpoint(answer: () => unknown | Promise<unknown>) {
  const bodies: Record<string, unknown>[] = []
  registerEndpoint("/api/calendars/create", {
    method: "POST",
    handler: async (event) => {
      bodies.push(await readBody(event))
      return answer()
    }
  })
  return bodies
}

describe("template chooser", () => {
  it("offers a blank calendar, then each template with what its calendar has", async () => {
    await mountDialog()

    expect(dialog().querySelector("h2")!.textContent).toContain("Léïm")
    expect(blank().textContent).toContain("Blank calendar")
    expect(shownIds()).toEqual([
      "gregorian",
      "exandria",
      "harptos",
      "republican",
      "galifar",
      "random"
    ])
    expect(tile("harptos").textContent).toContain("Calendar of Harptos")
    expect(tile("harptos").textContent).toContain("Forgotten Realms")
    expect(summaryOf("gregorian")).toBe("12 months · 7-day weeks · 1 moon")
    expect(summaryOf("exandria")).toBe("11 months · 7-day weeks · 2 moons")
    expect(summaryOf("harptos")).toBe("12 months · 10-day weeks · 1 moon")
    expect(summaryOf("republican")).toBe("12 months · 10-day weeks · no moons")
    expect(summaryOf("galifar")).toBe("12 months · 7-day weeks · 12 moons")
    expect(summaryOf("random")).toBe("Months, weeks, seasons and moons invented each time")
  })

  it("speaks the user's language", async () => {
    await useNuxtApp().$i18n.setLocale("fr")
    await mountDialog()

    expect(blank().textContent).toContain("Calendrier vierge")
    expect(tile("harptos").textContent).toContain("Royaumes Oubliés")
    expect(summaryOf("gregorian")).toBe("12 mois · semaines de 7 jours · 1 lune")
    expect(summaryOf("republican")).toBe("12 mois · semaines de 10 jours · aucune lune")
  })

  it("narrows the templates down, ignoring case and accents, the blank calendar staying", async () => {
    await mountDialog()

    await search("REVOLUTION")
    expect(shownIds()).toEqual(["republican"])
    await search("d&d")
    expect(shownIds()).toEqual(["exandria", "harptos", "galifar"])
    // Names and settings in the other language count too
    await search("royaumes")
    expect(shownIds()).toEqual(["harptos"])
    await search("calendar exandria")
    expect(shownIds()).toEqual(["exandria"])

    await search("Krynn")
    expect(shownIds()).toEqual([])
    expect(dialog().querySelector('[data-testid="templates-empty"]')!.textContent).toContain(
      "No template matches “Krynn”."
    )
    expect(blank()).not.toBeNull()

    await search("")
    expect(tiles()).toHaveLength(6)
  })

  it("hands a blank calendar over to the creation form", async () => {
    const wrapper = await mountDialog()

    blank().click()

    expect(wrapper.emitted("on-blank")).toHaveLength(1)
    expect(wrapper.emitted("on-close")).toBeUndefined()
  })

  it("creates the chosen template's calendar, then opens it", async () => {
    let answer!: () => void
    const bodies = createEndpoint(
      () => new Promise((resolve) => (answer = () => resolve({ data: { id: 81 } })))
    )
    const wrapper = await mountDialog()

    tile("galifar").click()
    await vi.waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({ name: "Galifar calendar", worldId: 3 })

    // On its way: a spinner on the tile, nothing else to click, no closing
    await flushPromises()
    expect(tile("galifar").querySelector('[data-testid="template-creating"]')).not.toBeNull()
    expect(tiles().every((tile) => tile.disabled)).toBe(true)
    expect(blank().disabled).toBe(true)
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    await flushPromises()
    expect(wrapper.emitted("on-close")).toBeUndefined()

    answer()
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith("/my/calendars/81"))
  })

  it("says so when the calendar cannot be created, and lets the GM try again", async () => {
    createEndpoint(() => {
      throw createError({ status: 500 })
    })
    await mountDialog()

    tile("gregorian").click()

    await vi.waitFor(() =>
      expect(useToast().toasts.value.map((toast) => toast.title)).toContain(
        "The calendar could not be created. Please try again."
      )
    )
    expect(navigate).not.toHaveBeenCalled()
    await flushPromises()
    expect(tile("gregorian").disabled).toBe(false)
  })

  it("closes when idle", async () => {
    const wrapper = await mountDialog()

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    await flushPromises()

    expect(wrapper.emitted("on-close")).toHaveLength(1)
  })
})
