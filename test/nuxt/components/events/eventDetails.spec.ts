import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { nextTick } from "vue"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { CalendarEventDetailsPopover } from "#components"
import type { Calendar } from "@@/models/CalendarConfig"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { Category } from "@@/models/Category"
import type { CalendarCharacter } from "@@/models/Characters"
import type { RPGDate } from "@@/models/Date"
import { calendar, character, claims, GM_ID, OTHER_USER_ID } from "../../fixtures"
import { byTestId, setWindowWidth, text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

let mounted: { unmount: () => void } | undefined

afterEach(() => {
  useModeration().closeReport()
  useCalendar().closeDetails()
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  user.value = null
})

/** The details of the calendar's first event, opened by `viewer` */
async function openDetails(viewer: string, overrides: Partial<Calendar> = {}) {
  user.value = claims(viewer)
  const store = useCalendar()
  store.setActiveCalendar(calendar(overrides))
  mounted = await mountSuspended(CalendarEventDetailsPopover, { attachTo: document.body })
  const anchor = document.body.appendChild(document.createElement("button"))
  store.openDetails({ kind: "event", event: store.baseEvents[0]! }, anchor)
  await vi.waitFor(() => expect(document.querySelector(".event-popover")).not.toBeNull())
  return document.querySelector<HTMLElement>(".event-popover")!
}

describe("event details", () => {
  // An icon-only button: three dots
  it("names the GM's actions menu", async () => {
    const popover = await openDetails(GM_ID)

    expect(popover.querySelector('button[aria-label="Event actions"]')).not.toBeNull()
  })

  it("has no actions menu for visitors", async () => {
    const popover = await openDetails(OTHER_USER_ID)

    expect(popover.querySelector('button[aria-label="Event actions"]')).toBeNull()
  })

  it("lets visitors report the event, in place of the GM's menu", async () => {
    const popover = await openDetails(OTHER_USER_ID)

    const flag = popover.querySelector<HTMLElement>('button[aria-label="Report the event"]')!
    flag.click()
    await vi.waitFor(() => expect(useCalendar().isDetailsOpen).toBe(false))

    const event = useCalendar().baseEvents[0]!
    expect(useModeration().reportItem.value).toEqual({
      target: "event",
      targetId: event.id,
      name: event.title,
      calendarName: "Test calendar"
    })
    expect(useModeration().reportOpen.value).toBe(true)
  })

  it("marks secret categories, and edits them too from the guest preview", async () => {
    const [death, feast] = calendar().categories as [Category, Category]
    const wedding: CalendarEvent = {
      id: 1,
      title: "Wedding",
      startDate: { day: 10, month: 1, year: 5 },
      category: feast,
      secondaryCategories: [{ ...death, secret: true }]
    }
    const popover = await openDetails(GM_ID, { events: [wedding] })
    const named = () =>
      [...document.querySelectorAll('[data-testid="event-categories"] li')].map((item) =>
        item.textContent?.trim()
      )
    expect(named()).toEqual(["fête", "mort"])
    expect(popover.querySelectorAll('[aria-label="Hidden from visitors"]')).toHaveLength(1)

    const store = useCalendar()
    store.closeDetails()
    store.setGuestPreview(true)
    const anchor = document.body.appendChild(document.createElement("button"))
    store.openDetails({ kind: "event", event: store.currentEvents[0]! }, anchor)
    await vi.waitFor(() => expect(named()).toEqual(["fête"]))

    document.querySelector<HTMLElement>('button[aria-label="Event actions"]')!.click()
    const edit = await vi.waitFor(() => {
      const item = document.querySelector<HTMLElement>('[role="option"]')
      expect(item?.textContent?.trim()).toBe("Edit")
      return item!
    })
    edit.click()
    await vi.waitFor(() => expect(store.isEditEventModalOpen).toBe(true))
    expect(store.lastActiveEvent?.secondaryCategories).toEqual([{ ...death, secret: true }])
    store.isEditEventModalOpen = false
    store.setGuestPreview(false)
  })

  it("never offers the GM to report their own event", async () => {
    const popover = await openDetails(GM_ID)

    expect(popover.querySelector('button[aria-label="Report the event"]')).toBeNull()
  })
})

describe("ages in an event", () => {
  const day = (day: number, month: number, year: number): RPGDate => ({ day, month, year })
  const people = () => [
    character(1, "Mira", { birth: day(12, 1, 2) }),
    character(2, "Hask", { birth: day(3, 1, 0), death: day(13, 1, 5) }),
    character(3, "Nene", { birth: day(13, 1, 5) }),
    character(4, "Orsel", { birth: day(1, -1, 1) }),
    character(5, "Veil", { birth: day(1, 0, 0), hidden: true })
  ]

  interface Setting {
    end?: RPGDate
    pins?: number[]
    characters?: CalendarCharacter[]
  }

  async function openEvent({ end, pins = [], characters = people() }: Setting = {}) {
    user.value = claims(GM_ID)
    const store = useCalendar()
    store.setActiveCalendar(calendar({ characters }))
    pins.forEach(store.toggleCharacterPin)
    mounted = await mountSuspended(CalendarEventDetailsPopover, { attachTo: document.body })
    const anchor = document.body.appendChild(document.createElement("button"))
    const event = { ...store.baseEvents[0]!, startDate: day(11, 1, 5), endDate: end }
    store.openDetails({ kind: "event", event }, anchor)
    await vi.waitFor(() => expect(document.querySelector(".event-popover")).not.toBeNull())
    return { store, anchor }
  }
  const rows = () =>
    [...document.querySelectorAll("[data-testid=event-ages-row]")].map((row) =>
      [...row.querySelectorAll("p")].map((line) => text(line)).join(" ")
    )

  beforeEach(() => {
    useCalendar().activeCalendar = null
  })
  afterEach(() => {
    const store = useCalendar()
    store.setGuestPreview(false)
    people()
      .filter(({ id }) => store.isCharacterPinned(id))
      .forEach(({ id }) => store.toggleCharacterPin(id))
    useUiStore().closeSidebar()
    setWindowWidth(1024)
  })

  it("are those of the pinned characters only, on its first day", async () => {
    const { store } = await openEvent({ pins: [1, 5] })
    expect(rows()).toEqual(["Mira 2", "Veil Private character 5"])

    store.toggleCharacterPin(4)
    await nextTick()
    expect(rows()).toEqual(["Mira 2", "Orsel Birth year only 3 or 4", "Veil Private character 5"])

    store.setGuestPreview(true)
    await nextTick()
    expect(rows()).toEqual(["Mira 2", "Orsel Birth year only 3 or 4"])
  })

  it("say what changes before it ends", async () => {
    await openEvent({ pins: [1, 2, 3, 4], end: day(14, 1, 5) })
    expect(rows()).toEqual([
      "Hask Died at 5, on 13 Secundo 5",
      "Mira 2 → 32, then 3",
      "Nene Born during the event",
      "Orsel Birth year only 3 or 4"
    ])
    const spoken = document.querySelector("[data-testid=event-ages-row] .sr-only")!
    expect(text(spoken as HTMLElement)).toBe("2, then 3")
  })

  it("are only a button when nobody is pinned", async () => {
    await openEvent()
    expect(rows()).toEqual([])
    expect(text(byTestId("event-ages"))).toBe("See all ages")
  })

  it("are left out when turned off, or when no birth is known", async () => {
    const { store } = await openEvent({ pins: [1] })
    store.setShowEventAges(false)
    await nextTick()
    expect(byTestId("event-ages")).toBeNull()
    mounted!.unmount()
    store.closeDetails()

    store.setShowEventAges(true)
    await openEvent({ characters: [character(1, "Hask", { death: day(1, 1, 1) })] })
    expect(byTestId("event-ages")).toBeNull()
  })

  it("go to a death from the portrait's menu, the card closing only then", async () => {
    const { store } = await openEvent({ pins: [2] })
    byTestId("character-menu")!.click()
    await vi.waitFor(() => expect(byTestId("character-menu-death")).not.toBeNull())
    expect(store.isDetailsOpen).toBe(true)

    byTestId("character-menu-death")!.click()
    await nextTick()
    expect(store.isDetailsOpen).toBe(false)
    expect(store.currentRPGDate).toEqual(day(13, 1, 5))
    store.jumpToDefaultDate()
  })

  it("make a list the keyboard can scroll when it is long", async () => {
    await openEvent({ pins: [1, 2, 3, 4] })
    const list = () => document.querySelector("[data-testid=event-ages] ul")!
    expect(list().hasAttribute("tabindex")).toBe(false)
    useCalendar().toggleCharacterPin(5)
    await nextTick()
    expect(list().getAttribute("tabindex")).toBe("0")
  })

  it("lead to the ages tab on the event's date, the card staying open", async () => {
    setWindowWidth(1440)
    const { store } = await openEvent()
    byTestId("event-ages-all")!.click()
    await nextTick()
    expect(store.sidebarTab).toBe("ages")
    expect(store.sidebarDate).toEqual(day(11, 1, 5))
    expect(store.isDetailsOpen).toBe(true)
    expect(useUiStore().isSidebarOpened).toBe(false)
  })

  it("have their button disabled while the ages tab shows them already", async () => {
    setWindowWidth(1440)
    const { store } = await openEvent()
    const isDisabled = () => byTestId("event-ages-all")!.getAttribute("aria-disabled")
    store.sidebarTab = "date"
    await nextTick()
    expect(isDisabled()).toBe("false")

    byTestId("event-ages-all")!.focus()
    byTestId("event-ages-all")!.click()
    await nextTick()
    expect(isDisabled()).toBe("true")
    expect(document.activeElement).toBe(byTestId("event-ages-all"))

    store.setSidebarDate(day(12, 1, 5))
    await nextTick()
    expect(isDisabled()).toBe("false")

    store.selectDate(day(11, 1, 5))
    await nextTick()
    expect(isDisabled()).toBe("true")
  })

  it("keep their button enabled on a phone, where the ages tab is out of sight", async () => {
    setWindowWidth(375)
    const { store } = await openEvent()
    store.sidebarTab = "ages"
    store.selectDate(day(11, 1, 5))
    await nextTick()
    expect(byTestId("event-ages-all")!.getAttribute("aria-disabled")).toBe("false")
  })

  it("lead to the sidebar's sheet on a phone, the card closing", async () => {
    setWindowWidth(375)
    const { store, anchor } = await openEvent()
    byTestId("event-ages-all")!.click()
    await nextTick()
    expect(store.sidebarTab).toBe("ages")
    expect(store.isDetailsOpen).toBe(false)
    expect(useUiStore().isSidebarOpened).toBe(true)
    expect(document.activeElement).toBe(anchor)
  })
})
