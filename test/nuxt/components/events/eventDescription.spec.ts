import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { nextTick } from "vue"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import {
  CalendarEventCard,
  CalendarEventDescription,
  CalendarEventDetailsPopover
} from "#components"
import type { CalendarCharacter } from "@@/models/Characters"
import { calendar, character, claims, events, GM_ID, OTHER_USER_ID } from "../../fixtures"
import { byTestId, text } from "../../helpers"

const { user, navigateTo } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null), navigateTo: vi.fn() }
})
mockNuxtImport("useSupabaseUser", () => () => user)
mockNuxtImport("navigateTo", () => navigateTo)

const person = (id: number, name: string, extra: Partial<CalendarCharacter> = {}) =>
  character(id, name, { shortId: `mentioned-${id}`, ...extra })
const mention = (id: number, name: string) =>
  `<span data-character="mentioned-${id}">${name}</span>`

const HTML = `<p>${mention(1, "Ilse")} meets ${mention(2, "Old Hask")}, ${mention(3, "Veil")} and ${mention(4, "Gone")}.</p>`
const people = () => ({
  characters: [person(1, "Ilse <& Sons>", { description: "Harbour captain" })],
  mentionedCharacters: [
    person(2, "Hask", { portraitPath: "https://example.test/hask.webp" }),
    person(3, "Veil", { hidden: true })
  ]
})

let mounted: { unmount: () => void } | undefined
const card = () => byTestId("character-mention-popover")
const cardName = () => card()?.getAttribute("aria-label")

function load(viewer = GM_ID) {
  user.value = claims(viewer)
  const store = useCalendar()
  store.setActiveCalendar(calendar(people()))
  return store
}

async function show(viewer = GM_ID) {
  const store = load(viewer)
  const wrapper = await mountSuspended(CalendarEventDescription, {
    props: { html: HTML, class: "content" },
    attachTo: document.body
  })
  mounted = wrapper
  const links = [...document.querySelectorAll<HTMLAnchorElement>("a.character-mention")]
  const area = links[0]!.closest<HTMLElement>(".content")!
  return { store, wrapper, area, links }
}

const pointer = (target: Element, type: string, pointerType = "mouse", relatedTarget?: Element) =>
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType, relatedTarget }))
const click = (target: Element, init: MouseEventInit = {}) => {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, ...init })
  target.dispatchEvent(event)
  return event
}
const tap = (target: Element) => {
  pointer(target, "pointerdown", "touch")
  return click(target)
}
const opened = (name: string) => vi.waitFor(() => expect(cardName()).toBe(name))
const closed = () => vi.waitFor(() => expect(card()).toBeNull())

beforeEach(() => {
  navigateTo.mockReset()
})
afterEach(() => {
  vi.restoreAllMocks()
  useCalendar().setGuestPreview(false)
  useCalendar().closeDetails()
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  user.value = null
})

describe("the characters mentioned in an event", () => {
  it("are links with their current name, and plain text once deleted", async () => {
    const { area, links } = await show()

    expect(text(area)).toBe("Ilse <& Sons> meets Hask, Veil and Gone.")
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/my/characters/1",
      "/my/characters/2",
      "/my/characters/3"
    ])
  })

  it("lead others to the public pages", async () => {
    const { links } = await show(OTHER_USER_ID)
    expect(links[1]!.getAttribute("href")).toBe("/characters/mentioned-2")
  })

  it("are plain text in the guest preview when private, and their card closes", async () => {
    const { store, area, links } = await show()
    pointer(links[2]!, "pointerover")
    await opened("Veil")

    store.setGuestPreview(true)
    await closed()
    expect(area.querySelectorAll("a")).toHaveLength(2)
    expect(text(area)).toContain("Veil")
  })

  it("are not links inside a search result, which is a button", async () => {
    load()
    const event = { ...events()[0]!, description: HTML }
    const wrapper = await mountSuspended(CalendarEventCard, { props: { event, as: "button" } })
    expect(wrapper.find("a").exists()).toBe(false)
    expect(wrapper.text()).toContain("Old Hask")

    await wrapper.setProps({ as: "article" })
    expect(wrapper.findAll("a.character-mention")).toHaveLength(3)
  })
})

describe("the card of a mentioned character", () => {
  it("opens on hover, stays while the mouse is on it, then closes", async () => {
    const { links } = await show()
    pointer(links[0]!, "pointerover")
    await nextTick()
    expect(card()).toBeNull()
    await opened("Ilse <& Sons>")
    expect(text(card())).toContain("Harbour captain")
    expect(card()!.querySelector("a")).toBeNull()

    pointer(links[0]!, "pointerout")
    card()!.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }))
    await new Promise((resolve) => setTimeout(resolve, 260))
    expect(card()).not.toBeNull()

    card()!.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }))
    await closed()
  })

  it("does not open when the mouse only passes", async () => {
    const { links } = await show()
    pointer(links[0]!, "pointerover")
    pointer(links[0]!, "pointerout")
    await new Promise((resolve) => setTimeout(resolve, 350))
    expect(card()).toBeNull()
  })

  it("follows the keyboard's focus, which stays on the link", async () => {
    const { links } = await show()
    vi.spyOn(Element.prototype, "matches").mockReturnValue(true)
    links[0]!.focus()
    await opened("Ilse <& Sons>")
    expect(document.activeElement).toBe(links[0])

    links[1]!.focus()
    await opened("Hask")
    links[1]!.blur()
    await closed()
  })

  it("opens at the first tap, and a second one goes to the page", async () => {
    const { wrapper, links } = await show()
    expect(tap(links[1]!).defaultPrevented).toBe(true)
    await opened("Hask")
    expect(navigateTo).not.toHaveBeenCalled()
    expect(card()!.querySelector("a")!.getAttribute("href")).toBe("/my/characters/2")

    tap(links[1]!)
    expect(navigateTo).toHaveBeenCalledExactlyOnceWith("/my/characters/2")
    expect(wrapper.emitted("query:close-popover")).toHaveLength(1)
    await closed()
  })

  it("moves to another name tapped", async () => {
    const { links } = await show()
    tap(links[1]!)
    await opened("Hask")
    tap(links[0]!)
    await opened("Ilse <& Sons>")
    expect(navigateTo).not.toHaveBeenCalled()
  })
})

describe("a click on a mentioned character", () => {
  it.each([
    ["the mouse", { detail: 1 }],
    ["the Enter key", { detail: 0 }]
  ])("goes to the page with %s", async (_, init) => {
    const { links } = await show()
    expect(click(links[0]!, init).defaultPrevented).toBe(true)
    expect(navigateTo).toHaveBeenCalledExactlyOnceWith("/my/characters/1")
  })

  it.each(["ctrlKey", "metaKey", "shiftKey"])("is the browser's with %s", async (key) => {
    const { links } = await show()
    expect(click(links[0]!, { [key]: true }).defaultPrevented).toBe(false)
    expect(navigateTo).not.toHaveBeenCalled()
  })

  it("closes the event's details", async () => {
    const store = load()
    mounted = await mountSuspended(CalendarEventDetailsPopover, { attachTo: document.body })
    const anchor = document.body.appendChild(document.createElement("button"))
    store.openDetails({ kind: "event", event: { ...events()[0]!, description: HTML } }, anchor)
    await vi.waitFor(() => expect(document.querySelector(".event-popover a")).not.toBeNull())

    const popover = document.querySelector(".event-popover")!
    await vi.waitFor(() => expect(document.activeElement).toBe(popover))
    click(popover.querySelector("a.character-mention")!)
    expect(store.isDetailsOpen).toBe(false)
    expect(navigateTo).toHaveBeenCalledOnce()
  })
})
