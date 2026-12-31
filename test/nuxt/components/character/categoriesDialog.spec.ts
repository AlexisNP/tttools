import { afterEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, readBody } from "h3"
import type { Category } from "@@/models/Category"
import type { Character } from "@@/models/Characters"
import CharactersPage from "~/pages/my/worlds/[id]/characters.vue"
import { useToast } from "~/components/ui/toast"
import { calendar, claims, GM_ID } from "../../fixtures"
import { allByTestId, byTestId, text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const sailors: Category = { id: 3, name: "sailors", color: "blue", hidden: false }
const traitors: Category = { id: 4, name: "traitors", color: "red", hidden: true }
const character = (id: number, category: Category | null = null): Character => ({
  id,
  shortId: `c${id}`,
  name: `Guard ${id}`,
  hidden: false,
  categories: category ? [category] : []
})

let mounted: { unmount: () => void } | undefined
let nextId = 1900
let stored: Category[]
let characters: Character[]
let loadFails = false
let saveFailure: { statusCode: number; data?: object } | null = null
const saves: unknown[] = []

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  useToast().dismiss()
  loadFails = false
  saveFailure = null
  saves.length = 0
})

async function open() {
  const id = ++nextId
  user.value = claims(GM_ID)
  registerEndpoint("/api/worlds/query", () => ({
    data: { id, name: "Léïm", gmId: GM_ID, state: "published" }
  }))
  registerEndpoint("/api/calendars/query", () => ({ data: [calendar({ isMain: true })] }))
  registerEndpoint("/api/characters/query", () => ({ data: characters }))
  registerEndpoint(`/api/worlds/${id}/character-categories`, () => {
    if (loadFails) throw createError({ statusCode: 500 })
    return { data: stored }
  })
  registerEndpoint(`/api/worlds/${id}/character-categories`, {
    method: "PUT",
    handler: async (event) => {
      if (saveFailure) throw createError(saveFailure)
      const { categories } = await readBody<{ categories: Category[] }>(event)
      saves.push(categories)
      stored = categories.map((category, index) => ({ id: 10 + index, ...category }))
      characters = characters.map((item) => ({
        ...item,
        categories: stored.filter(({ id }) => item.categories?.some((one) => one.id === id))
      }))
      return { data: stored }
    }
  })
  mounted = await mountSuspended(CharactersPage, {
    route: `/my/worlds/${id}/characters`,
    attachTo: document.body
  })
  await flushPromises()
  byTestId("character-categories")!.click()
  await vi.waitFor(() => expect(byTestId("character-categories-form")).not.toBeNull())
}
const names = () => allByTestId("category-name").map((input) => (input as HTMLInputElement).value)
const listed = (...expected: string[]) => vi.waitFor(() => expect(names()).toEqual(expected))
const save = () => byTestId<HTMLButtonElement>("character-categories-save")!
const closed = () => vi.waitFor(() => expect(byTestId("character-categories-form")).toBeNull())
async function add(name: string) {
  const field = byTestId<HTMLInputElement>("new-category-name")!
  field.value = name
  field.dispatchEvent(new Event("input"))
  await flushPromises()
  byTestId("add-category")!.click()
  await flushPromises()
}

describe("the categories of a world's characters", () => {
  it("are created from an empty world", async () => {
    stored = []
    characters = []
    await open()
    await vi.waitFor(() => expect(byTestId("category-list-empty")).not.toBeNull())
    expect(text(byTestId("character-categories-form"))).toContain("Each character of Léïm")
    await add("Sailors")
    save().click()
    await closed()
    expect(saves).toEqual([[{ name: "Sailors", color: expect.any(String), hidden: false }]])
    expect(useToast().toasts.value[0]!.title).toBe("The categories were saved.")

    byTestId("character-categories")!.click()
    await listed("Sailors")
  })

  it("names the deleted ones that have characters, then loads the characters again", async () => {
    stored = [sailors, traitors]
    characters = [character(1, sailors), character(2, sailors), character(3)]
    await open()
    await listed("sailors", "traitors")
    expect(byTestId("character-categories-lost")).toBeNull()

    for (const button of allByTestId("category-delete").toReversed()) button.click()
    await flushPromises()
    const items = [...byTestId("character-categories-lost")!.querySelectorAll("li")]
    expect(items.map(text)).toEqual(["Sailors: 2 characters"])
    expect(text(byTestId("character-categories-lost"))).toContain(
      "These deleted categories will be removed from their characters, with the relationships towards them:"
    )

    save().click()
    await closed()
    expect(saves).toEqual([[]])
    expect(allByTestId("characters-group")).toHaveLength(1)
    expect(byTestId("characters-first-category")).not.toBeNull()
  })

  it("are not saved with a name used twice, nor kept when cancelled", async () => {
    stored = [sailors]
    characters = []
    await open()
    await listed("sailors")
    await add("Sailors")
    expect(save().disabled).toBe(true)
    ;[...byTestId("character-categories-form")!.querySelectorAll("button")]
      .find((button) => text(button) === "Cancel")!
      .click()
    await closed()

    byTestId("character-categories")!.click()
    await listed("sailors")
    expect(saves).toEqual([])
  })

  it("stay open when the save fails, and tell a banned account why", async () => {
    stored = [sailors]
    characters = []
    saveFailure = { statusCode: 500 }
    await open()
    await listed("sailors")
    save().click()
    await vi.waitFor(() =>
      expect(text(byTestId("character-categories-save-error"))).toBe(
        "Error: The categories could not be saved. Try again."
      )
    )
    expect(names()).toEqual(["sailors"])

    saveFailure = { statusCode: 403, data: { errors: [{ path: [], code: "account_banned" }] } }
    save().click()
    const shown = () => useToast().toasts.value.filter(({ open }) => open)
    await vi.waitFor(() => expect(shown().map(({ title }) => title)).toEqual(["Not saved"]))
    await vi.waitFor(() => expect(save().disabled).toBe(false))
    expect(byTestId("character-categories-save-error")).toBeNull()
  })

  it("say when they cannot be loaded, and load again on demand", async () => {
    stored = [sailors]
    characters = []
    loadFails = true
    await open()
    await vi.waitFor(() => expect(byTestId("character-categories-load-error")).not.toBeNull())
    expect(save().disabled).toBe(true)

    loadFails = false
    ;[...byTestId("character-categories-form")!.querySelectorAll("button")]
      .find((button) => text(button) === "Try again")!
      .click()
    await listed("sailors")
  })
})
