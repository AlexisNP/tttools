import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, readBody } from "h3"
import { CharacterList } from "#components"
import type { Category } from "@@/models/Category"
import type { Character } from "@@/models/Characters"
import { useToast } from "~/components/ui/toast"
import { GM_ID } from "../../fixtures"
import { allByTestId, byTestId, text } from "../../helpers"

const sailors: Category = { id: 3, name: "sailors", color: "blue", hidden: false }
const traitors: Category = { id: 4, name: "traitors", color: "red", hidden: true }

const character = (id: number, name: string, extra: Partial<Character> = {}): Character => ({
  id,
  shortId: `c${id}`,
  name,
  hidden: false,
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...extra
})
const cast = () => [
  character(1, "Ysolde", { categories: [sailors] }),
  character(2, "Hask", { categories: [traitors] }),
  character(3, "Tobin", { hidden: true })
]

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined
const received: unknown[] = []
const reload = vi.fn(async () => {})

function answer(handler: () => unknown = () => ({ updated: 1 })) {
  registerEndpoint("/api/worlds/7/characters", {
    method: "PATCH",
    handler: async (event) => {
      received.push(await readBody(event))
      return handler()
    }
  })
}

async function mountList(characters = cast(), categories: Category[] = [sailors, traitors]) {
  mounted = await mountSuspended(CharacterList, {
    props: {
      characters,
      categories,
      world: { id: 7, name: "Léïm", gmId: GM_ID, state: "published" },
      calendars: [],
      reload
    },
    attachTo: document.body
  })
}

const row = (name: string) =>
  allByTestId("character-row").find((element) => text(element).includes(name))!
const checkbox = (name: string) =>
  row(name).querySelector<HTMLElement>('[data-testid="character-row-select"]')!
const selected = () =>
  allByTestId("character-row")
    .filter((element) => element.querySelector('[aria-checked="true"]'))
    .map((element) => text(element.querySelector('[data-testid="character-row-name"]')))
const isSaveDisabled = () => byTestId<HTMLButtonElement>("bulk-save")!.disabled
const openToasts = () => useToast().toasts.value.filter(({ open }) => open)

async function click(element: HTMLElement | null) {
  element!.click()
  await flushPromises()
}

async function search(value: string) {
  const input = byTestId<HTMLInputElement>("characters-search")!
  input.value = value
  input.dispatchEvent(new Event("input"))
  await flushPromises()
}

async function choose(testId: string, option: string) {
  byTestId(testId)!.dispatchEvent(
    new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" })
  )
  await flushPromises()
  const item = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (element) => text(element) === option
  )!
  item.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerType: "mouse" }))
  await flushPromises()
}

const option = (name: string) =>
  allByTestId("character-category-option").find((element) => text(element).startsWith(name))!
const box = (name: string) => option(name).querySelector<HTMLElement>('[role="checkbox"]')!
const states = () =>
  allByTestId("character-category-option").map((element) => [
    text(element),
    element.querySelector('[role="checkbox"]')!.getAttribute("aria-checked")
  ])

async function openDialog(...names: string[]) {
  for (const name of names) await click(checkbox(name))
  byTestId("characters-bulk-edit")!.focus()
  await click(byTestId("characters-bulk-edit"))
  await vi.waitFor(() => expect(byTestId("characters-bulk-form")).not.toBeNull())
}

async function save() {
  await click(byTestId("bulk-save"))
  await vi.waitFor(() => expect(received).toHaveLength(1))
  await flushPromises()
}

beforeEach(() => {
  received.length = 0
  reload.mockReset()
  answer()
})

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  useToast().toasts.value.splice(0)
})

describe("the bar of the selected characters", () => {
  it("counts the selected characters the filters list, and leaves with the last one", async () => {
    await mountList()
    expect(byTestId("characters-bulk-bar")).toBeNull()

    await click(checkbox("Ysolde"))
    expect(text(byTestId("characters-selected"))).toBe("1 character selected")
    expect(text(byTestId("characters-bulk-edit"))).toBe("Edit 1 character")
    await click(checkbox("Hask"))
    expect(text(byTestId("characters-selected"))).toBe("2 characters selected")

    await search("hask")
    expect(text(byTestId("characters-selected"))).toBe("1 character selected")
    await search("nobody")
    expect(byTestId("characters-bulk-bar")).toBeNull()
  })

  it("clears the selection on request", async () => {
    await mountList()
    await click(checkbox("Ysolde"))
    await click(byTestId("characters-clear-selection"))

    expect(selected()).toEqual([])
    expect(document.activeElement).toBe(byTestId("characters-select-all"))
  })
})

describe("editing several characters", () => {
  it("exports the selected characters, and keeps them selected", async () => {
    await mountList()
    await click(checkbox("Ysolde"))
    await click(checkbox("Tobin"))
    await click(byTestId("characters-bulk-export"))
    await vi.waitFor(() => expect(byTestId("characters-export")).not.toBeNull())

    expect(text(document.querySelector('[role="dialog"] h2'))).toBe("Export 2 characters")
    expect(byTestId("characters-export-left-out")).not.toBeNull()
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    await vi.waitFor(() => expect(byTestId("characters-export")).toBeNull())
    expect(selected()).toEqual(["Tobin", "Ysolde"])
  })

  it("opens with every field left as is, which cannot be saved", async () => {
    await mountList()
    await openDialog("Ysolde", "Tobin")

    expect(text(document.querySelector('[role="dialog"] h2'))).toBe("Edit 2 characters")
    expect(states()).toEqual([
      ["Sailors1 of 2", "mixed"],
      ["Traitors", "false"]
    ])
    expect(byTestId("bulk-visibility-keep")!.dataset.state).toBe("on")
    expect(isSaveDisabled()).toBe(true)

    await click(byTestId("bulk-visibility-keep"))
    expect(byTestId("bulk-visibility-keep")!.dataset.state).toBe("on")
  })

  it("adds a category to them all, sending nothing else, then loads the list again", async () => {
    await mountList()
    reload.mockImplementation(async () => {
      await mounted!.setProps({
        characters: cast().map((item) =>
          item.id === 2 ? item : { ...item, categories: [sailors] }
        )
      })
    })
    await openDialog("Ysolde", "Tobin")
    await click(box("Sailors"))
    expect(states()[0]).toEqual(["Sailors", "true"])
    await save()

    expect(received).toEqual([{ ids: [3, 1], changes: { addCategoryIds: [3] } }])
    await vi.waitFor(() => expect(byTestId("characters-bulk-form")).toBeNull())
    expect(reload).toHaveBeenCalledOnce()
    expect(selected()).toEqual([])
    expect(byTestId("characters-bulk-bar")).toBeNull()
    expect(allByTestId("characters-group").map((group) => text(group.querySelector("h2")))).toEqual(
      ["Sailors", "Traitors"]
    )
    expect(openToasts()).toMatchObject([
      { title: "2 characters were updated.", variant: "success" }
    ])
    expect(document.activeElement).toBe(byTestId("characters-select-all"))
  })

  it("adds one category and removes another in one save", async () => {
    await mountList()
    await openDialog("Hask")
    await click(box("Sailors"))
    await click(box("Traitors"))
    expect(states()).toEqual([
      ["Sailors", "true"],
      ["Traitors", "false"]
    ])
    await click(byTestId("bulk-visibility-private"))
    await save()

    expect(received).toEqual([
      { ids: [2], changes: { addCategoryIds: [3], removeCategoryIds: [4], hidden: true } }
    ])
  })

  it("goes back to the dash, which changes nothing", async () => {
    await mountList()
    await openDialog("Ysolde", "Tobin")
    const seen: (string | null)[] = []
    for (let press = 0; press < 3; press++) {
      await click(box("Sailors"))
      seen.push(box("Sailors").getAttribute("aria-checked"))
    }
    expect(seen).toEqual(["true", "false", "mixed"])
    expect(isSaveDisabled()).toBe(true)
  })

  it("does not save more than 10 categories for a character", async () => {
    const many = Array.from({ length: 11 }, (_, id) => ({ id: id + 1, name: `group ${id}` }))
    await mountList(
      [character(1, "Ysolde", { categories: many.slice(1) }), character(2, "Hask")],
      many
    )
    await openDialog("Ysolde", "Hask")
    await click(box("Group 0"))
    expect(text(byTestId("bulk-too-many-categories"))).toBe(
      "Error: A character has at most 10 categories."
    )
    expect(isSaveDisabled()).toBe(true)

    await click(box("Group 5"))
    await click(box("Group 5"))
    expect(byTestId("bulk-too-many-categories")).toBeNull()
    await save()
    expect(received).toEqual([
      { ids: [2, 1], changes: { addCategoryIds: [1], removeCategoryIds: [6] } }
    ])
  })

  it("focuses the search when the saved characters leave the filters", async () => {
    await mountList()
    reload.mockImplementation(async () => {
      await mounted!.setProps({ characters: cast().map((item) => ({ ...item, hidden: false })) })
    })
    await search("tobin")
    await choose("characters-visibility", "Private")
    await openDialog("Tobin")
    await click(byTestId("bulk-visibility-public"))
    await save()

    await vi.waitFor(() => expect(byTestId("characters-bulk-form")).toBeNull())
    expect(allByTestId("character-row")).toEqual([])
    expect(document.activeElement).toBe(byTestId("characters-search"))
  })

  it("only changes the visibility in a world without categories", async () => {
    await mountList([character(1, "Ysolde"), character(2, "Hask")], [])
    await openDialog("Ysolde", "Hask")
    expect(byTestId("bulk-categories")).toBeNull()

    await click(byTestId("bulk-visibility-private"))
    await save()
    expect(received).toEqual([{ ids: [2, 1], changes: { hidden: true } }])
  })

  it("says how many stay private by a category once saved", async () => {
    await mountList()
    await openDialog("Ysolde", "Hask")
    expect(byTestId("bulk-stays-private")).toBeNull()

    await click(byTestId("bulk-visibility-public"))
    expect(text(byTestId("bulk-stays-private"))).toBe(
      "1 character will stay private, because one of its categories is private."
    )
    await click(box("Traitors"))
    expect(text(byTestId("bulk-stays-private"))).toBe(
      "2 characters will stay private, because one of their categories is private."
    )
    await click(box("Traitors"))
    expect(byTestId("bulk-stays-private")).toBeNull()
  })

  it("leaves out those on whom the private category is hidden", async () => {
    const [ysolde, ...others] = cast()
    const secretly = { ...ysolde!, categories: [{ ...traitors, secret: true }] }
    await mountList([secretly, ...others])
    await openDialog("Ysolde", "Hask")
    await click(byTestId("bulk-visibility-public"))

    expect(text(byTestId("bulk-stays-private"))).toBe(
      "1 character will stay private, because one of its categories is private."
    )
  })

  it("forgets the changes of a dialog that was cancelled, keeping the selection", async () => {
    await mountList()
    await openDialog("Ysolde")
    await click(byTestId("bulk-visibility-private"))
    await click(byTestId("bulk-cancel"))
    await vi.waitFor(() => expect(byTestId("characters-bulk-form")).toBeNull())
    expect(selected()).toEqual(["Ysolde"])
    await vi.waitFor(() => expect(document.activeElement).toBe(byTestId("characters-bulk-edit")))

    await openDialog()
    expect(byTestId("bulk-visibility-keep")!.dataset.state).toBe("on")
    expect(received).toEqual([])
  })

  it("keeps the dialog and the selection when the save fails", async () => {
    answer(() => {
      throw createError({ statusCode: 500 })
    })
    await mountList()
    await openDialog("Ysolde")
    await click(byTestId("bulk-visibility-private"))
    await save()

    await vi.waitFor(() => expect(openToasts()).toHaveLength(1))
    expect(openToasts()[0]).toMatchObject({
      title: "No character was changed. Reload the page and try again.",
      variant: "destructive"
    })
    expect(byTestId("bulk-visibility-private")!.dataset.state).toBe("on")
    expect(isSaveDisabled()).toBe(false)
    expect(selected()).toEqual(["Ysolde"])
    expect(reload).not.toHaveBeenCalled()
  })

  it("tells a banned account why nothing was saved", async () => {
    answer(() => {
      throw createError({
        statusCode: 403,
        data: { errors: [{ path: [], code: "account_banned", message: "Refusé" }] }
      })
    })
    await mountList()
    await openDialog("Ysolde")
    await click(byTestId("bulk-visibility-private"))
    await save()

    await vi.waitFor(() => expect(openToasts()).toHaveLength(1))
    expect(openToasts()[0]).toMatchObject({ title: "Not saved" })
    expect(selected()).toEqual(["Ysolde"])
  })
})
