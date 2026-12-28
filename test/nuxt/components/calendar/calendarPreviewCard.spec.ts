import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { strFromU8, unzipSync } from "fflate"
import { CalendarPreviewCard } from "#components"
import { useToast } from "~/components/ui/toast"
import type { Calendar } from "@@/models/CalendarConfig"
import { calendar, claims, GM_ID, OTHER_USER_ID } from "../../fixtures"
import { spyDownloads, type Download } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

/** A calendar as the world page lists it: in full, with its dates of creation */
const listed = (overrides: Partial<Calendar> = {}) =>
  calendar({ createdAt: "2026-12-01T10:00:00Z", moons: [], eventNb: [{ count: 5 }], ...overrides })

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined

async function mountCard(card: Calendar = listed(), showActions = true) {
  const wrapper = await mountSuspended(CalendarPreviewCard, {
    props: { calendar: card, gmId: GM_ID, showActions },
    attachTo: document.body
  })
  mounted = wrapper
  await flushPromises()
  return wrapper
}

const menuButton = () =>
  document.body.querySelector<HTMLButtonElement>('[data-testid="calendar-card-menu"]')
const item = (testId: string) =>
  document.body.querySelector<HTMLElement>(`[data-testid="calendar-card-${testId}"]`)!

async function openMenu() {
  // Opened with the keyboard: happy-dom's synthetic pointer events don't satisfy Reka's trigger
  menuButton()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
  await flushPromises()
}

/** The files the browser was asked to download */
let downloads: Download[] = []

beforeEach(() => {
  user.value = claims(GM_ID)
  downloads = spyDownloads()
})

afterEach(() => {
  // Unmount first: clearing the DOM under an open menu makes Vue's later unmount fail
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  useToast().dismiss()
  vi.restoreAllMocks()
})

describe("calendar card", () => {
  it("names its full-card link after the calendar", async () => {
    await mountCard()

    const link = document.body.querySelector('a[href^="/my/calendars/"]')!
    expect(link.textContent).toBe("")
    expect(link.getAttribute("aria-label")).toBe("Test calendar")
  })
})

describe("calendar card's author", () => {
  const mountAuthored = async (name?: string | null) => {
    mounted = await mountSuspended(CalendarPreviewCard, {
      props: { calendar: listed(), author: { id: GM_ID, name } },
      attachTo: document.body
    })
  }

  it("links to their profile, above the card's own link", async () => {
    await mountAuthored("Tarn Hollow")

    expect(item("author").textContent!.trim()).toBe("By Tarn Hollow")
    const link = item("author").querySelector("a")!
    expect(link.getAttribute("href")).toBe(`/users/${GM_ID}`)
    expect(link.className).toContain("z-20")
  })

  it("links to someone without a public name too", async () => {
    await mountAuthored(null)

    expect(item("author").textContent!.trim()).toBe("By an unnamed author")
    expect(item("author").querySelector("a")).not.toBeNull()
  })

  it("is not there unless the page asks for it", async () => {
    await mountCard()

    expect(item("author")).toBeNull()
  })
})

describe("calendar card menu", () => {
  it("is always there for the calendar's GM, named after the calendar", async () => {
    await mountCard()

    expect(menuButton()!.getAttribute("aria-label")).toBe("Actions on Test calendar")
    await openMenu()
    expect(
      [...document.body.querySelectorAll('[role="menuitem"]')].map((i) => i.textContent?.trim())
    ).toEqual(["Edit the calendar", "Export (.json)", "Export (.zip)", "Delete the calendar"])
  })

  it("is not there for others, or where actions are off", async () => {
    user.value = claims(OTHER_USER_ID)
    await mountCard()
    expect(menuButton()).toBeNull()

    mounted!.unmount()
    user.value = claims(GM_ID)
    await mountCard(listed(), false)
    expect(menuButton()).toBeNull()
  })

  it("hands editing and deleting over to the page", async () => {
    const wrapper = await mountCard()

    await openMenu()
    item("edit").click()
    await flushPromises()
    await openMenu()
    item("delete").click()

    expect(wrapper.emitted("on-edit")).toHaveLength(1)
    expect(wrapper.emitted("on-delete")).toHaveLength(1)
  })

  it("exports the calendar it shows, private content included", async () => {
    await mountCard()

    await openMenu()
    item("export-json").click()
    await vi.waitFor(() => expect(downloads).toHaveLength(1))

    expect(downloads[0]!.name).toMatch(/^test-calendar-\d{4}-\d{2}-\d{2}\.json$/)
    const file = JSON.parse(await downloads[0]!.blob.text())
    // Ancient times is a hidden event
    expect(file.calendar.events.map(({ title }: { title: string }) => title)).toContain(
      "Ancient times"
    )
  })

  it("reads the calendar in full first when the card has it without its events", async () => {
    registerEndpoint("/api/calendars/query", () => ({ data: listed({ name: "Read again" }) }))
    await mountCard(listed({ events: undefined, moons: undefined } as Partial<Calendar>))

    await openMenu()
    item("export-zip").click()
    await vi.waitFor(() => expect(downloads).toHaveLength(1))

    expect(downloads[0]!.name).toMatch(/^read-again-.*\.zip$/)
    const [json] = Object.values(unzipSync(new Uint8Array(await downloads[0]!.blob.arrayBuffer())))
    expect(JSON.parse(strFromU8(json!)).calendar.events).toHaveLength(5)
  })

  it("says so when the file cannot be made", async () => {
    registerEndpoint("/api/calendars/query", () => ({ data: null }))
    await mountCard(listed({ events: undefined } as Partial<Calendar>))

    await openMenu()
    item("export-json").click()

    await vi.waitFor(() =>
      expect(useToast().toasts.value[0]).toMatchObject({
        title: "The file could not be made. Try again.",
        variant: "destructive"
      })
    )
    expect(downloads).toEqual([])
  })
})

describe("main calendar on its card", () => {
  const mountMain = async (props: { isMain?: boolean; canBeMain?: boolean }) => {
    mounted = await mountSuspended(CalendarPreviewCard, {
      props: { calendar: listed({ isMain: true }), gmId: GM_ID, showActions: true, ...props },
      attachTo: document.body
    })
    return mounted
  }

  it("has its badge only when the page asks for it", async () => {
    await mountMain({})
    expect(item("main")).toBeNull()

    mounted!.unmount()
    await mountMain({ isMain: true })
    expect(item("main").textContent!.trim()).toBe("Main calendar")
  })

  it("is chosen from the menu, only when the page allows it", async () => {
    await mountMain({ isMain: true })
    await openMenu()
    expect(item("make-main")).toBeNull()

    mounted!.unmount()
    document.body.innerHTML = ""
    const wrapper = await mountMain({ canBeMain: true })
    await openMenu()
    expect(item("make-main").textContent!.trim()).toBe("Make it the main calendar")
    item("make-main").click()
    await flushPromises()

    expect(wrapper.emitted("on-make-main")).toHaveLength(1)
    expect(wrapper.emitted("on-edit")).toBeUndefined()
  })
})

describe("calendar card's metadata", () => {
  afterEach(() => mounted?.unmount())

  it("says its state and its number of events in one phrase", async () => {
    await mountCard(listed({ state: "published" }), false)
    expect(item("meta").textContent!.trim()).toBe("Public, 5 available events")
  })

  it("leaves out a state it does not know", async () => {
    await mountCard(listed({ state: undefined as never, eventNb: [{ count: 1 }] }), false)
    expect(item("meta").textContent!.trim()).toBe("1 available event")
  })
})
