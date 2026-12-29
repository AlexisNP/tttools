import { afterEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarCharacterMenu, UiDropdownMenu } from "#components"
import type { CalendarCharacter } from "@@/models/Characters"
import type { RPGDate } from "@@/models/Date"
import { calendar, character, claims, GM_ID, OTHER_USER_ID } from "../../fixtures"
import { byTestId, text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const day = (day: number, month: number, year: number): RPGDate => ({ day, month, year })
const life = { birth: day(3, 1, -66), death: day(19, 0, 5) }

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined

afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  useCalendar().setGuestPreview(false)
  useCalendar().jumpToDefaultDate()
  document.body.innerHTML = ""
  user.value = null
  await useNuxtApp().$i18n.setLocale("en")
})

async function open(extra: Partial<CalendarCharacter> = life, viewer: string | null = GM_ID) {
  user.value = viewer ? claims(viewer) : null
  const store = useCalendar()
  store.setActiveCalendar(calendar({ characters: [character(7, "Hask", extra)] }))
  return { store, ...(await openFor(store.visibleCharacters[0]!)) }
}

async function openFor(shown: CalendarCharacter) {
  mounted = await mountSuspended(CalendarCharacterMenu, {
    props: { character: shown },
    attachTo: document.body
  })
  const button = mounted.get("[data-testid=character-menu]")
  await button.trigger("click")
  await flushPromises()
  return { button, wrapper: mounted }
}

const lines = () => [...document.querySelectorAll("[role=menuitem]")].map(text)
const href = () => byTestId("character-menu-page")!.getAttribute("href")

describe("the menu of a character's portrait", () => {
  it("lets the GM edit the character, or go to their birth or death", async () => {
    const { button } = await open()

    expect(button.attributes("aria-label")).toBe("Actions for Hask")
    expect(button.attributes("aria-expanded")).toBe("true")
    expect(lines()).toEqual([
      "Edit the character",
      "Go to the birth 3 Secundo -66",
      "Go to the death 19 Primo 5"
    ])
    expect(href()).toBe("/my/characters/7?edit=1")
  })

  it("is only a button until its first use, with the mouse or the keyboard", async () => {
    user.value = claims(GM_ID)
    useCalendar().setActiveCalendar(calendar())
    mounted = await mountSuspended(CalendarCharacterMenu, {
      props: { character: character(7, "Hask", life) },
      attachTo: document.body
    })
    const button = mounted.get("[data-testid=character-menu]")
    expect(mounted.findComponent(UiDropdownMenu).exists()).toBe(false)
    expect(button.attributes()).toMatchObject({ "aria-haspopup": "menu", "aria-expanded": "false" })

    await button.trigger("focus")
    expect(mounted.findComponent(UiDropdownMenu).exists()).toBe(true)
    expect(lines()).toEqual([])
    await button.trigger("keydown", { key: "ArrowDown" })
    await flushPromises()
    expect(lines()).toHaveLength(3)

    const menu = document.querySelector<HTMLElement>("[role=menu]")!
    expect(menu.id).toBe(button.attributes("aria-controls"))
    expect(menu.getAttribute("aria-labelledby")).toBe(button.attributes("id"))
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    await vi.waitFor(() => expect(lines()).toEqual([]))
    await vi.waitFor(() => expect(document.activeElement).toBe(button.element))
  })

  it.each([null, OTHER_USER_ID])("leads others to the public page", async (viewer) => {
    await open(life, viewer)
    expect(lines()[0]).toBe("See the character")
    expect(lines()).toHaveLength(3)
    expect(href()).toBe("/characters/character-7")
  })

  it.each([
    ["birth", day(3, 1, -66)],
    ["death", day(19, 0, 5)]
  ] as const)("goes to the %s, selected and in the sidebar", async (key, date) => {
    const { store, wrapper } = await open()
    byTestId(`character-menu-${key}`)!.click()
    await flushPromises()

    expect(store.currentRPGDate).toEqual(date)
    expect(store.selectedDate).toEqual(date)
    expect(store.sidebarDate).toEqual(date)
    expect(wrapper.emitted("go")).toHaveLength(1)
    expect(lines()).toEqual([])
  })

  it.each<[string, Partial<CalendarCharacter>]>([
    ["unknown", {}],
    ["known by its year alone", { birth: day(1, -1, 4), death: day(1, -1, 5) }],
    ["in a month the calendar does not have", { birth: day(1, 3, 4) }],
    ["on a day the month does not have", { death: day(29, 1, 5) }]
  ])("leaves out a date %s", async (_, extra) => {
    await open(extra)
    expect(lines()).toEqual(["Edit the character"])
  })

  it("leaves out the dates hidden from visitors, in the guest preview", async () => {
    user.value = claims(GM_ID)
    const store = useCalendar()
    store.setActiveCalendar(
      calendar({ characters: [character(7, "Hask", { ...life, hiddenDeath: true })] })
    )
    store.setGuestPreview(true)
    await openFor(store.visibleCharacters[0]!)
    expect(byTestId("character-menu-birth")).not.toBeNull()
    expect(byTestId("character-menu-death")).toBeNull()
  })

  it("says it in French", async () => {
    await useNuxtApp().$i18n.setLocale("fr")
    const { button } = await open()
    expect(button.attributes("aria-label")).toBe("Actions pour Hask")
    expect(lines()).toEqual([
      "Modifier le personnage",
      "Aller à la naissance 3 Secundo -66",
      "Aller au décès 19 Primo 5"
    ])
  })
})
