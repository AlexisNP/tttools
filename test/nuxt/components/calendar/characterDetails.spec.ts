import { afterEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { CalendarEventCharacter, CalendarEventDetailsPopover } from "#components"
import type { CalendarCharacter } from "@@/models/Characters"
import type { CharacterDate } from "#shared/utils/calendar"
import { calendar, character, claims, GM_ID, OTHER_USER_ID } from "../../fixtures"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const CARD = '[data-testid="character-date-details"]'
const PRONOUNS = '[data-testid="character-card-pronouns"]'
const PRIVATE = '[data-testid="character-date-private"]'
let mounted: { unmount: () => void }[] = []

afterEach(async () => {
  useCalendar().closeDetails()
  mounted.forEach((wrapper) => wrapper.unmount())
  mounted = []
  document.body.innerHTML = ""
  user.value = null
  await useNuxtApp().$i18n.setLocale("en")
})

describe("a character's date, opened", () => {
  const birth = { day: 8, month: 1, year: -29 }
  const death = { day: 20, month: 1, year: 5 }
  const birthday: CharacterDate = { kind: "birthday", date: { ...birth, year: 5 }, age: 34 }
  const ysolde = (extra: Partial<CalendarCharacter> = {}) =>
    character(7, "Ysolde Marrow", { birth, description: "Harbour captain", ...extra })

  async function open(date = birthday, shown = ysolde(), viewer = GM_ID) {
    user.value = claims(viewer)
    const store = useCalendar()
    store.setActiveCalendar(calendar())
    const tile = await mountSuspended(CalendarEventCharacter, {
      props: { character: shown, date },
      attachTo: document.body
    })
    mounted.push(
      tile,
      await mountSuspended(CalendarEventDetailsPopover, { attachTo: document.body })
    )
    const button = tile.get("button")
    await button.trigger("click")
    await vi.waitFor(() => expect(document.querySelector(CARD)).not.toBeNull())
    return { store, button, card: document.querySelector<HTMLElement>(CARD)! }
  }
  const link = (card: HTMLElement) => card.querySelector("a")!.getAttribute("href")

  it("tells who, what and when, and leads the GM to the character", async () => {
    const { button, card } = await open()

    expect(card.getAttribute("aria-label")).toBe("Ysolde Marrow")
    for (const text of ["Birthday, 34 years", "8 Secundo 5", "2 days ago", "Harbour captain"]) {
      expect(card.textContent).toContain(text)
    }
    expect(link(card)).toBe("/my/characters/7")
    expect(card.querySelector(PRONOUNS)).toBeNull()
    expect(card.querySelector(PRIVATE)).toBeNull()
    expect(card.textContent).not.toContain("Event actions")
    expect(button.attributes("aria-expanded")).toBe("true")

    await button.trigger("click")
    expect(button.attributes("aria-expanded")).toBe("false")
  })

  it("leads others to the public page", async () => {
    const { card } = await open(birthday, ysolde(), OTHER_USER_ID)
    expect(link(card)).toBe("/characters/character-7")
  })

  it("goes from a birthday to the birth", async () => {
    const { store, card } = await open()
    const goToBirth = [...card.querySelectorAll("button")].find((button) =>
      button.textContent!.includes("Go to the birth")
    )!
    goToBirth.click()

    expect(store.isDetailsOpen).toBe(false)
    expect(store.currentRPGDate).toMatchObject({ month: 1, year: -29 })
    store.jumpToDefaultDate()
  })

  it("goes to the death from the portrait's menu", async () => {
    const { store, card } = await open(birthday, ysolde({ death: { ...death, year: 6 } }))
    card.querySelector<HTMLElement>("[data-testid=character-menu]")!.click()
    const line = () => document.querySelector<HTMLElement>("[data-testid=character-menu-death]")
    await vi.waitFor(() => expect(line()).not.toBeNull())
    expect(store.isDetailsOpen).toBe(true)
    line()!.click()

    expect(store.isDetailsOpen).toBe(false)
    expect(store.currentRPGDate).toEqual({ ...death, year: 6 })
    store.jumpToDefaultDate()
  })

  it("gives the age at death when the birth is known", async () => {
    const { card } = await open({ kind: "death", date: death }, ysolde({ death }))
    expect(card.textContent).toContain("Death, aged 34")
    expect(card.textContent).not.toContain("Go to the birth")
  })

  it("gives no age without the birth", async () => {
    const { card } = await open({ kind: "death", date: death }, ysolde({ death, birth: null }))
    expect(card.textContent).toContain("Death")
    expect(card.textContent).not.toContain("aged")
  })

  it("says it in French", async () => {
    await useNuxtApp().$i18n.setLocale("fr")
    const { card } = await open(birthday, ysolde({ pronouns: "en:she/her, fr:elle" }))
    expect(card.querySelector(PRONOUNS)!.textContent).toMatch(/^\s*Pronoms\s*elle\s*$/)
    expect(card.textContent).toContain("Anniversaire, 34 ans")
    expect(card.textContent).toContain("Voir le personnage")
  })

  it("tells the GM what visitors do not see", async () => {
    const { card } = await open(birthday, ysolde({ hidden: true }))
    expect(card.querySelector(PRIVATE)!.textContent).toContain("Private character")
  })

  it("says the character is private when its category is", async () => {
    const { card } = await open(
      birthday,
      ysolde({ categories: [{ id: 4, name: "traitors", hidden: true }], hiddenBirth: true })
    )
    expect(card.querySelector(PRIVATE)!.textContent).toContain("Private character")
  })

  it("tells a hidden date from a private character", async () => {
    const { card } = await open(birthday, ysolde({ hiddenBirth: true }))
    expect(card.querySelector(PRIVATE)!.textContent).toContain("Hidden from visitors")
  })

  it("says when moderation hid the character", async () => {
    const { card } = await open(
      birthday,
      ysolde({ moderation: { hiddenAt: "2026-12-27T00:00:00Z" } })
    )
    expect(card.textContent).toContain("This character is hidden by moderation")
  })

  it("never opens the event deletion with the Delete key", async () => {
    const { store } = await open()
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete" }))
    expect(store.isDeleteEventModalOpen).toBe(false)
  })
})
