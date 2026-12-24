import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, getQuery } from "h3"
import WorldPage from "~/pages/my/worlds/[id].vue"
import { CalendarPreviewCard } from "#components"
import { useToast } from "~/components/ui/toast"
import { calendar, claims, GM_ID } from "../../fixtures"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const NAMES: Record<number, string> = { 1: "Lunar", 2: "Solar" }
const answers = new Map<number, () => void>()
let mounted: { unmount: () => void } | undefined
let nextId = 800
let isFailing = false

async function mountWorld() {
  const id = ++nextId
  registerEndpoint("/api/worlds/query", () => ({
    data: { id, name: "Léïm", gmId: GM_ID, state: "published" }
  }))
  registerEndpoint("/api/calendars/query", async (event) => {
    const query = getQuery(event)
    if (!query.id) {
      expect(query.full).toBeUndefined()
      const listed = { events: undefined, categories: undefined, moons: undefined }
      return { data: [1, 2].map((id) => calendar({ id, name: NAMES[id], ...listed })) }
    }
    await new Promise<void>((resolve) => answers.set(Number(query.id), resolve))
    if (isFailing) throw createError({ statusCode: 500 })
    return { data: calendar({ id: Number(query.id), name: NAMES[Number(query.id)], moons: [] }) }
  })
  const page = await mountSuspended(WorldPage, {
    route: `/my/worlds/${id}`,
    attachTo: document.body
  })
  mounted = page
  await vi.waitFor(() => expect(page.findAllComponents(CalendarPreviewCard)).toHaveLength(2))

  const card = (id: number) => page.findAllComponents(CalendarPreviewCard)[id - 1]!.vm
  return {
    edit: (id: number) => card(id).$emit("on-edit"),
    remove: (id: number) => card(id).$emit("on-delete")
  }
}

async function answer(id: number) {
  await vi.waitFor(() => expect(answers.has(id)).toBe(true))
  answers.get(id)!()
  answers.delete(id)
  await flushPromises()
}
const dialog = () => document.querySelector('[role="alertdialog"]')
const settle = () => new Promise((resolve) => setTimeout(resolve, 100))

beforeEach(() => {
  user.value = claims(GM_ID)
  isFailing = false
})

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  answers.clear()
  document.body.innerHTML = ""
  user.value = null
})

describe("editing a calendar from its world", () => {
  it("reads the calendar in full first, with its moons and categories", async () => {
    const { edit } = await mountWorld()

    edit(2)
    await settle()
    expect(dialog()).toBeNull()

    await answer(2)
    await vi.waitFor(() => expect(dialog()?.textContent).toContain("Solar"))
    const tabs = [...dialog()!.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent)
    expect(tabs.join()).toMatch(/Moons/)
    expect(tabs.join()).toMatch(/Categories/)
  })

  it("opens the last calendar asked for, whichever answers first", async () => {
    const { edit } = await mountWorld()

    edit(1)
    edit(2)
    await answer(2)
    await vi.waitFor(() => expect(dialog()?.textContent).toContain("Solar"))
    await answer(1)
    await settle()

    expect(dialog()!.textContent).not.toContain("Lunar")
  })

  it("does not open over the deletion of a calendar", async () => {
    const { edit, remove } = await mountWorld()

    edit(1)
    remove(2)
    await vi.waitFor(() => expect(dialog()?.textContent).toContain("Solar"))
    await answer(1)
    await settle()

    expect(document.querySelectorAll('[role="alertdialog"]')).toHaveLength(1)
    expect(dialog()!.textContent).not.toContain("Lunar")
  })

  it("stays closed when the calendar cannot be read, and says so", async () => {
    useToast().toasts.value.splice(0)
    isFailing = true
    const { edit } = await mountWorld()

    edit(1)
    await answer(1)
    await answer(1)
    await vi.waitFor(() =>
      expect(useToast().toasts.value.map(({ title }) => title)).toEqual([
        "The calendar could not be loaded. Try again."
      ])
    )
    expect(dialog()).toBeNull()
  })
})
