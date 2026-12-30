import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { CharacterPortrait, CharacterPreviewCard } from "#components"
import type { Character } from "@@/models/Characters"
import { claims, GM_ID, OTHER_USER_ID } from "../../fixtures"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const EMPTY = '[data-testid="character-portrait-empty"]'
const META = '[data-testid="character-card-meta"]'
const CATEGORY = '[data-testid="character-card-category"]'

const imageWidth = (width: number) =>
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(width)

beforeEach(() => {
  user.value = null
  imageWidth(800)
})
afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ""
})

describe("character portrait", () => {
  const mountPortrait = (image?: string | null) =>
    mountSuspended(CharacterPortrait, { props: { image, alt: "Portrait of Ilse" } })

  it("shows a stored portrait from its public bucket", async () => {
    const img = (await mountPortrait("7/a.webp")).get("img")
    expect(img.attributes("src")).toBe(
      "http://supabase.test/storage/v1/object/public/character-portraits/7/a.webp"
    )
    expect(img.attributes("alt")).toBe("Portrait of Ilse")
  })

  it("shows an image that is not stored yet as it is", async () => {
    const img = (await mountPortrait("blob:http://localhost/1")).get("img")
    expect(img.attributes("src")).toBe("blob:http://localhost/1")
  })

  it("shows a figure without a portrait, or when its file is missing", async () => {
    const without = await mountPortrait(null)
    expect(without.find("img").exists()).toBe(false)
    expect(without.find(EMPTY).exists()).toBe(true)

    const broken = await mountPortrait("7/a.webp")
    expect(broken.find(EMPTY).exists()).toBe(false)
    await broken.get("img").trigger("error")
    expect(broken.find("img").exists()).toBe(false)
    expect(broken.find(EMPTY).exists()).toBe(true)

    await broken.setProps({ image: "7/b.webp" })
    expect(broken.get("img").attributes("src")).toContain("/7/b.webp")
  })

  it("shows the figure when the file failed before the page was ready", async () => {
    imageWidth(0)
    expect((await mountPortrait("7/a.webp")).find(EMPTY).exists()).toBe(true)
  })
})

describe("character card", () => {
  const mountCard = (overrides: Partial<Character> = {}) =>
    mountSuspended(CharacterPreviewCard, {
      props: {
        character: { id: 7, shortId: "abc", name: "Ilse Varn", hidden: false, ...overrides },
        gmId: GM_ID
      }
    })
  const inYear = (year: number) => ({ day: 1, month: 0, year })

  it("leads the GM to their page, and others to the public one", async () => {
    const link = async () => (await mountCard()).get("a").attributes()
    expect(await link()).toMatchObject({ href: "/characters/abc", "aria-label": "Ilse Varn" })
    user.value = claims(OTHER_USER_ID)
    expect((await link()).href).toBe("/characters/abc")
    user.value = claims(GM_ID)
    expect((await link()).href).toBe("/my/characters/7")
  })

  it("shows the summary, the years and what is private", async () => {
    const wrapper = await mountCard({
      description: "Harbour master",
      hidden: true,
      birth: inYear(1377),
      death: inYear(1449)
    })
    expect(wrapper.text()).toContain("Harbour master")
    expect(wrapper.get(META).text()).toMatch(/^Private\s*1377 to 1449$/)
    expect((await mountCard({ birth: inYear(1418) })).get(META).text()).toBe("Born in 1418")
    expect((await mountCard({ death: inYear(1450) })).get(META).text()).toBe("Died in 1450")
  })

  it("shows the category first, and a private one makes the character private", async () => {
    const category = { id: 3, name: "sailors", color: "blue" as const }
    const wrapper = await mountCard({ categories: [category], birth: inYear(1418) })
    expect(wrapper.get(META).text()).toMatch(/^Sailors\s*Born in 1418$/)
    expect(wrapper.get(CATEGORY).classes()).toContain("element-blue")

    const hidden = await mountCard({ categories: [{ id: 4, name: "traitors", hidden: true }] })
    expect(hidden.get(META).text()).toMatch(/^Traitors\s*Private$/)
    expect(hidden.get(CATEGORY).classes()).toContain("element-none")
  })

  it("marks a category hidden for the character, who stays public", async () => {
    const wrapper = await mountCard({
      categories: [
        { id: 3, name: "merchants" },
        { id: 4, name: "rebels", secret: true }
      ]
    })
    const marks = wrapper
      .findAll(CATEGORY)
      .map((one) => one.find('[data-testid="character-card-secret"]'))
    expect(marks.map((mark) => mark.exists())).toEqual([false, true])
    expect(marks[1]!.attributes("aria-label")).toBe("Hidden from visitors")
    expect(wrapper.text()).not.toContain("Private")
  })

  it("shows two categories, and how many more there are", async () => {
    const categories = ["heron", "marrow", "port", "smiths"].map((name, id) => ({ id, name }))
    const wrapper = await mountCard({ categories })
    expect(wrapper.findAll(CATEGORY).map((one) => one.text())).toEqual(["Heron", "Marrow"])
    const more = wrapper.get('[data-testid="character-card-more"]')
    expect(more.get('[aria-hidden="true"]').text()).toBe("+2")
    expect(more.get(".sr-only").text()).toBe("Port, Smiths")
    const two = await mountCard({ categories: categories.slice(0, 2) })
    expect(two.find('[data-testid="character-card-more"]').exists()).toBe(false)
  })

  it("leaves out what the character does not have", async () => {
    const wrapper = await mountCard()
    expect(wrapper.find(META).exists()).toBe(false)
    expect(wrapper.find("p").exists()).toBe(false)
    expect(wrapper.find(EMPTY).exists()).toBe(true)
  })

  it("leaves the portrait to the name next to it, for screen readers", async () => {
    expect((await mountCard({ portraitPath: "7/a.webp" })).get("img").attributes("alt")).toBe("")
  })
})
