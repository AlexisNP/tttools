import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, getQuery, readBody } from "h3"
import WorldPage from "~/pages/my/worlds/[id]/index.vue"
import { CalendarPreviewCard } from "#components"
import { useToast } from "~/components/ui/toast"
import { calendar, claims, GM_ID, OTHER_USER_ID } from "../../fixtures"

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
let listedIds = [1, 2]
let mainId = 1
let refusal: { statusCode: number; data?: unknown } | null = null
let chosen: unknown[] = []

async function mountWorld() {
  const id = ++nextId
  registerEndpoint("/api/worlds/query", () => ({
    data: { id, name: "Léïm", gmId: GM_ID, state: "published" }
  }))
  registerEndpoint(`/api/worlds/${id}/main-calendar`, {
    method: "PATCH",
    handler: async (event) => {
      const body = await readBody(event)
      chosen.push(body)
      if (refusal) throw createError(refusal)
      mainId = body.calendarId
      return { id }
    }
  })
  registerEndpoint("/api/calendars/query", async (event) => {
    const query = getQuery(event)
    if (!query.id) {
      expect(query.full).toBeUndefined()
      const listed = { events: undefined, categories: undefined, moons: undefined }
      return {
        data: listedIds.map((id) =>
          calendar({ id, name: NAMES[id], isMain: id === mainId, ...listed })
        )
      }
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
  const cards = () => page.findAllComponents(CalendarPreviewCard)
  await vi.waitFor(() => expect(cards()).toHaveLength(listedIds.length))

  const card = (id: number) => cards().find((c) => c.props("calendar").id === id)!.vm
  return {
    order: () => cards().map((c) => c.props("calendar").id),
    badges: () =>
      cards()
        .filter((c) => c.find('[data-testid="calendar-card-main"]').exists())
        .map((c) => c.props("calendar").id),
    choosable: () =>
      cards()
        .filter((c) => c.props("canBeMain"))
        .map((c) => c.props("calendar").id),
    makeMain: (id: number) => card(id).$emit("on-make-main"),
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
const hint = () => document.querySelector('[data-testid="main-calendar-hint"]')
const toasts = () => useToast().toasts.value.map(({ title, variant }) => [title, variant] as const)
const settle = () => new Promise((resolve) => setTimeout(resolve, 100))

beforeEach(() => {
  user.value = claims(GM_ID)
  isFailing = false
  listedIds = [1, 2]
  mainId = 1
  refusal = null
  chosen = []
  useToast().toasts.value.splice(0)
})

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  answers.clear()
  document.body.innerHTML = ""
  user.value = null
})

describe("adding a calendar", () => {
  const add = () => document.querySelector<HTMLElement>('[data-testid="world-add-calendar"]')
  const empty = () => document.querySelector('[data-testid="card-empty"]')
  const none = () => document.querySelector('[data-testid="world-no-calendars"]')

  it("is offered to the owner, with or without calendars", async () => {
    await mountWorld()
    expect(add()?.textContent).toContain("Add a calendar")
    expect(add()?.closest("ul")).toBeNull()
    mounted?.unmount()

    listedIds = []
    await mountWorld()
    await vi.waitFor(() =>
      expect(empty()?.textContent).toContain("This world has no calendars yet.")
    )
    expect(document.querySelectorAll('[data-testid="world-add-calendar"]')).toHaveLength(1)
    expect(empty()!.contains(add())).toBe(true)
    expect(none()).toBeNull()
    add()!.click()
    await vi.waitFor(() =>
      expect(document.querySelector('[data-testid="template-blank"]')).not.toBeNull()
    )
  })

  it("is not offered to someone who does not own the world", async () => {
    user.value = claims(OTHER_USER_ID)
    await mountWorld()

    expect(add()).toBeNull()
    expect(none()).toBeNull()
  })

  it("tells someone else when the world has no public calendar", async () => {
    user.value = claims(OTHER_USER_ID)
    listedIds = []
    await mountWorld()

    await vi.waitFor(() =>
      expect(none()?.textContent?.trim()).toBe("This world has no public calendars.")
    )
    expect(add()).toBeNull()
  })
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

describe("the main calendar of a world", () => {
  it("comes first with its badge, whatever its age", async () => {
    mainId = 2
    const { order, badges, choosable } = await mountWorld()

    expect(order()).toEqual([2, 1])
    expect(badges()).toEqual([2])
    expect(choosable()).toEqual([1])
    expect(hint()!.textContent!.trim()).toBe(
      "The main calendar is the one this world's inhabitants use every day."
    )
  })

  it("is not mentioned for a lone calendar", async () => {
    listedIds = [1]
    const { badges, choosable } = await mountWorld()

    expect(badges()).toEqual([])
    expect(choosable()).toEqual([])
    expect(hint()).toBeNull()
  })

  it("has no hint for someone else", async () => {
    user.value = claims(OTHER_USER_ID)
    const { badges } = await mountWorld()

    expect(badges()).toEqual([1])
    expect(hint()).toBeNull()
  })

  it("changes when the GM chooses another, and says so", async () => {
    const { order, badges, makeMain } = await mountWorld()

    makeMain(2)
    await vi.waitFor(() =>
      expect(toasts()).toEqual([['"Solar" is now the main calendar.', "success"]])
    )
    expect(chosen).toEqual([{ calendarId: 2 }])
    expect(order()).toEqual([2, 1])
    expect(badges()).toEqual([2])
    await vi.waitFor(() =>
      expect(document.activeElement?.getAttribute("aria-label")).toBe("Actions on Solar")
    )
  })

  it("stays when the choice fails, and says so", async () => {
    refusal = { statusCode: 500 }
    const { order, badges, makeMain } = await mountWorld()

    makeMain(2)
    await vi.waitFor(() =>
      expect(toasts()).toEqual([
        ["The main calendar could not be changed. Try again.", "destructive"]
      ])
    )
    expect(order()).toEqual([1, 2])
    expect(badges()).toEqual([1])
  })

  it("tells a banned account why it cannot choose", async () => {
    refusal = {
      statusCode: 403,
      data: { errors: [{ path: [], code: "account_banned", message: "Suspendu" }] }
    }
    const { makeMain } = await mountWorld()

    makeMain(2)
    await vi.waitFor(() => expect(toasts()).toHaveLength(1))
    expect(toasts()[0]![0]).not.toContain("main calendar")
  })

  it("names its replacement before it is deleted, not for another calendar", async () => {
    const { remove } = await mountWorld()
    const line = () => document.querySelector('[data-testid="calendar-delete-main"]')

    remove(2)
    await vi.waitFor(() => expect(dialog()?.textContent).toContain("Solar"))
    expect(line()).toBeNull()

    remove(1)
    await vi.waitFor(() =>
      expect(line()?.textContent?.trim()).toBe(
        'This is the world\'s main calendar. "Solar" will replace it.'
      )
    )
  })
})
