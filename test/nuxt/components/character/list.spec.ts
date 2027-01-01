import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises, type VueWrapper } from "@vue/test-utils"
import { createError, getQuery, readBody } from "h3"
import { CharacterList } from "#components"
import type { Calendar } from "@@/models/CalendarConfig"
import type { Category } from "@@/models/Category"
import type { Character } from "@@/models/Characters"
import { Select } from "~/components/ui/select"
import { useToast } from "~/components/ui/toast"
import WorldPage from "~/pages/my/worlds/[id]/index.vue"
import CharactersPage from "~/pages/my/worlds/[id]/characters.vue"
import { calendar, claims, GM_ID, OTHER_USER_ID } from "../../fixtures"
import { allByTestId, byTestId, text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const character = (id: number, extra: Partial<Character> = {}): Character => ({
  id,
  shortId: `c${id}`,
  name: `Guard ${id}`,
  hidden: false,
  updatedAt: new Date(Date.UTC(2026, 0, id)).toISOString(),
  ...extra
})
const many = (count: number) => Array.from({ length: count }, (_, index) => character(index + 1))

let mounted: { unmount: () => void } | undefined
let nextId = 900
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  user.value = null
})

const cards = () =>
  allByTestId("character-card").map((card) => card.querySelector("a")!.getAttribute("aria-label"))
const names = () => allByTestId("character-row-name").map(text)
const count = () => text(byTestId("characters-count"))

describe("the list of a world's characters", () => {
  const sailors: Category = { id: 3, name: "sailors", color: "blue", hidden: false }
  const traitors: Category = { id: 4, name: "Traitors", color: "red", hidden: true }
  const unused: Category = { id: 5, name: "merchants", color: "lime", hidden: false }
  const cast = () => [
    character(1, { name: "Ysolde", categories: [sailors], description: "Harbour captain" }),
    character(2, { name: "Hask", categories: [traitors] }),
    character(3, { name: "Ana", categories: [sailors], birth: { day: 1, month: 0, year: 1418 } }),
    character(4, { name: "Tobin", hidden: true })
  ]

  async function mountList(
    characters: Character[],
    {
      query = "",
      ...props
    }: { query?: string; categories?: Category[]; calendars?: Calendar[] } = {}
  ) {
    user.value = claims(GM_ID)
    Element.prototype.scrollIntoView = vi.fn()
    const reload = vi.fn(async () => {})
    const list = await mountSuspended(CharacterList, {
      props: {
        characters,
        world: { id: 7, name: "Léïm", gmId: GM_ID, state: "published" },
        calendars: [calendar({ isMain: true })],
        reload,
        ...props
      },
      route: `/my/worlds/7/characters${query}`,
      attachTo: document.body
    })
    mounted = list
    return { list, reload }
  }
  const all = { categories: [sailors, traitors, unused] }
  const groups = () =>
    allByTestId("characters-group").map((group) => [
      text(group.querySelector("h2")),
      [...group.querySelectorAll('[data-testid="character-row-name"]')].map(text).join(", ")
    ])
  const row = (name: string) =>
    allByTestId("character-row").find((element) => text(element).includes(name))!
  const inRow = (name: string, id: string) =>
    row(name).querySelector<HTMLElement>(`[data-testid="character-row-${id}"]`)
  const click = async (element: HTMLElement | null) => {
    element!.click()
    await flushPromises()
  }
  const search = async (value: string) => {
    const input = byTestId<HTMLInputElement>("characters-search")!
    input.value = value
    input.dispatchEvent(new Event("input"))
    await flushPromises()
  }
  const choose = async (list: VueWrapper, index: number, value: string) => {
    list.findAllComponents(Select)[index]!.vm.$emit("update:modelValue", value)
    await flushPromises()
  }
  const pressed = () =>
    [...byTestId("characters-order")!.querySelectorAll('[data-state="on"]')].map(text)

  it("groups by category, those without one first, by name in each", async () => {
    await mountList(cast(), all)
    expect(groups()).toEqual([
      ["No category", "Tobin"],
      ["Sailors", "Ana, Ysolde"],
      ["Traitors", "Hask"]
    ])
    expect(count()).toBe("4 characters")
    const [, sailing, plotting] = allByTestId("characters-group")
    expect(text(sailing!.querySelector("header"))).toBe("Sailors2 characters")
    expect(text(plotting!.querySelector("header"))).toContain("Private category")
    expect(inRow("Ana", "categories")).toBeNull()
  })

  it("leads to each character's page, with its summary, its years and a closed eye", async () => {
    await mountList(cast(), all)
    expect(inRow("Ysolde", "link")!.getAttribute("href")).toBe("/my/characters/1")
    expect(text(inRow("Ysolde", "summary"))).toBe("Harbour captain")
    expect(text(inRow("Ana", "dates"))).toBe("Born in 1418")
    const isPrivate = (name: string) => inRow(name, "private") !== null
    expect(["Ysolde", "Hask", "Ana", "Tobin"].map(isPrivate)).toEqual([false, true, false, true])
    expect(inRow("Ana", "link")!.querySelector("button")).toBeNull()
  })

  it("goes by name or by last edit, with the category on each line", async () => {
    await mountList(cast(), all)
    expect(pressed()).toEqual(["By category"])
    await click(byTestId("characters-order-name"))
    expect(groups()).toEqual([["By name", "Ana, Hask, Tobin, Ysolde"]])
    expect(text(inRow("Ana", "categories"))).toBe("Sailors")
    expect(inRow("Ana", "categories")!.querySelector(".element-blue")).not.toBeNull()
    expect(inRow("Ana", "more")).toBeNull()
    expect(text(inRow("Tobin", "categories"))).toBe("No category")

    await click(byTestId("characters-order-edit"))
    expect(groups()).toEqual([["Last edited", "Tobin, Ana, Hask, Ysolde"]])
    await click(byTestId("characters-order-edit"))
    expect(pressed()).toEqual(["Last edited"])
  })

  it("filters by text, category and visibility", async () => {
    const { list } = await mountList(cast(), all)
    await choose(list, 0, "3")
    expect(names()).toEqual(["Ana", "Ysolde"])
    expect(count()).toBe("2 of 4 characters")
    await search("harbour")
    expect(names()).toEqual(["Ysolde"])
    await search("")
    await choose(list, 0, "none")
    expect(names()).toEqual(["Tobin"])
    await choose(list, 0, "all")
    await choose(list, 1, "private")
    expect(names()).toEqual(["Tobin", "Hask"])
    await choose(list, 0, "5")
    expect(text(byTestId("characters-no-match"))).toBe("No character matches these filters.")
  })

  describe("with characters in several categories", () => {
    const both = () => {
      const [ysolde, ...others] = cast()
      return [{ ...ysolde!, categories: [unused, sailors] }, ...others]
    }
    const lines = (name: string) =>
      allByTestId("character-row").filter((element) => text(element).includes(name))
    const others = (name: string) =>
      lines(name).map((line) =>
        text(line.querySelector('[data-testid="character-row-categories"]'))
      )

    it("lists them under each one, with the others on the line, and counts them once", async () => {
      await mountList(both(), all)
      expect(groups()).toEqual([
        ["No category", "Tobin"],
        ["Merchants", "Ysolde"],
        ["Sailors", "Ana, Ysolde"],
        ["Traitors", "Hask"]
      ])
      expect(count()).toBe("4 characters")
      expect(others("Ysolde")).toEqual(["Sailors", "Merchants"])
      expect(others("Hask")).toEqual([""])
    })

    it("marks a category hidden for one character, and not for the others of its group", async () => {
      const [ysolde, ...rest] = cast()
      const secretly = { ...sailors, secret: true }
      await mountList([{ ...ysolde!, categories: [unused, secretly] }, ...rest], all)
      const marks = (name: string, id: string) =>
        lines(name).map((line) => line.querySelector(`[data-testid="character-row-${id}"]`))
      const isMarked = (name: string, id: string) => marks(name, id).map((mark) => mark !== null)

      expect(groups()).toContainEqual(["Merchants", "Ysolde"])
      expect(isMarked("Ysolde", "category-secret")).toEqual([true, false])
      expect(isMarked("Ysolde", "secret")).toEqual([false, true])
      expect(text(marks("Ysolde", "secret")[1]! as HTMLElement)).toBe("Hidden category")
      expect(isMarked("Ana", "secret")).toEqual([false])
      expect(inRow("Ysolde", "private")).toBeNull()

      await click(byTestId("characters-order-name"))
      expect(isMarked("Ysolde", "secret")).toEqual([false])
      const mark = marks("Ysolde", "category-secret")[0]!
      expect(mark.getAttribute("aria-label")).toBe("Hidden from visitors")
      expect(mark.closest(".bgc")!.classList).toContain("element-blue")
      expect(isMarked("Ana", "category-secret")).toEqual([false])
    })

    it("marks the only category of a character, without the categories column", async () => {
      const [ysolde, ...rest] = cast()
      await mountList([{ ...ysolde!, categories: [{ ...sailors, secret: true }] }, ...rest], all)
      expect(inRow("Ysolde", "categories")).toBeNull()
      expect(text(inRow("Ysolde", "secret"))).toBe("Hidden category")
    })

    it("shows how many more there are when the list goes by name", async () => {
      await mountList(both(), all)
      await click(byTestId("characters-order-name"))
      expect(lines("Ysolde")).toHaveLength(1)
      expect(text(inRow("Ysolde", "more"))).toBe("+1")
      expect(inRow("Ysolde", "categories")!.title).toBe("Merchants, Sailors")
    })

    it("lists only the group of the category chosen", async () => {
      const { list } = await mountList(both(), all)
      await choose(list, 0, "5")
      expect(groups()).toEqual([["Merchants", "Ysolde"]])
      expect(count()).toBe("1 of 4 characters")
    })

    it("ticks every line of a character at once", async () => {
      await mountList(both(), all)
      await click(inRow("Ysolde", "select"))
      expect(lines("Ysolde").map((line) => line.dataset.selected)).toEqual(["true", "true"])
      expect(text(byTestId("characters-bulk-bar"))).toContain("1 character selected")
    })

    it("has 50 lines a page", async () => {
      await mountList(
        many(30).map((item) => ({ ...item, categories: [unused, sailors] })),
        all
      )
      expect(names()).toHaveLength(50)
      expect(groups().map(([name]) => name)).toEqual(["Merchants", "Sailors"])
      expect(count()).toBe("30 characters")
      expect(byTestId("characters-pagination")).not.toBeNull()
    })
  })

  it("goes by name in a world without categories, and says what they are for", async () => {
    await mountList([character(10), character(2)], { categories: [] })
    expect(groups()).toEqual([["By name", "Guard 2, Guard 10"]])
    expect(text(byTestId("characters-first-category"))).toMatch(/^Create categories/)
    expect(byTestId("characters-category")).toBeNull()
    expect(byTestId("characters-order-category")).toBeNull()
    expect(inRow("Guard 2", "categories")).toBeNull()
  })

  it("forgets the category it filters by when that one is deleted", async () => {
    const { list } = await mountList([character(1), character(2, { categories: [sailors] })], {
      categories: [sailors]
    })
    await choose(list, 0, "3")
    expect(names()).toEqual(["Guard 2"])
    await list.setProps({ characters: [character(1), character(2)], categories: [] })
    expect(names()).toEqual(["Guard 1", "Guard 2"])
  })

  it("still groups by category when the categories cannot be loaded", async () => {
    await mountList(cast())
    expect(groups().map(([name]) => name)).toEqual(["No category", "Sailors", "Traitors"])
    expect(byTestId("characters-first-category")).toBeNull()
  })

  it("selects characters, or every one that matches", async () => {
    await mountList(cast(), all)
    const state = () => byTestId("characters-select-all")!.getAttribute("data-state")
    await click(inRow("Hask", "select"))
    expect(row("Hask").dataset.selected).toBe("true")
    expect(state()).toBe("indeterminate")
    await click(byTestId("characters-select-all"))
    expect(allByTestId("character-row").every((item) => item.dataset.selected === "true")).toBe(
      true
    )
    expect(state()).toBe("checked")
  })

  it("has 50 characters a page, kept in the address", async () => {
    await mountList(many(60), { categories: [] })
    expect(names()).toHaveLength(50)
    const second = [...byTestId("characters-pagination")!.querySelectorAll("button")].find(
      (button) => text(button) === "2"
    )!
    await click(second)
    expect(names()).toHaveLength(10)
    await vi.waitFor(() => expect(useRoute().query.page).toBe("2"))
    await click(byTestId("characters-order-edit"))
    expect(names()[0]).toBe("Guard 60")
    await vi.waitFor(() => expect(useRoute().query.page).toBeUndefined())
  })

  describe("editing and deleting from the list", () => {
    const whole = (): Character => ({
      ...cast()[0]!,
      pronouns: "en:she/her",
      wiki: "https://example.com/ysolde",
      hiddenBirth: true,
      birth: { day: 3, month: 1, year: 1 },
      calendarId: 42,
      sections: []
    })
    const saves: unknown[] = []
    let found: () => Character | null
    beforeEach(() => {
      saves.length = 0
      found = whole
      registerEndpoint("/api/characters/query", () => ({ data: found() }))
      registerEndpoint("/api/worlds/7/character-categories", () => ({ data: all.categories }))
      registerEndpoint("/api/characters/1", {
        method: "PATCH",
        handler: async (event) => {
          saves.push(await readBody(event))
          return { id: 1 }
        }
      })
      registerEndpoint("/api/characters/1", { method: "DELETE", handler: () => ({ id: 1 }) })
    })
    afterEach(() => useToast().dismiss())
    const toasts = () =>
      useToast()
        .toasts.value.filter(({ open }) => open)
        .map(({ title }) => title)
    const openForm = async () => {
      inRow("Ysolde", "edit")!.focus()
      await click(inRow("Ysolde", "edit"))
      await vi.waitFor(() => expect(byTestId("character-form")).not.toBeNull())
      await vi.waitFor(() =>
        expect(byTestId<HTMLButtonElement>("character-category-add")!.disabled).toBe(false)
      )
    }

    it("keeps the pronouns, the wiki link, the hidden dates and categories", async () => {
      found = () => ({ ...whole(), categories: [{ ...sailors, secret: true }, unused] })
      const { reload } = await mountList(cast(), all)
      await openForm()
      byTestId("character-form")!.dispatchEvent(new Event("submit", { cancelable: true }))
      await vi.waitFor(() => expect(byTestId("character-form")).toBeNull())
      expect(saves).toEqual([
        {
          name: "Ysolde",
          description: "Harbour captain",
          pronouns: "en:she/her",
          wiki: "https://example.com/ysolde",
          hidden: false,
          categoryIds: [3, 5],
          secretCategoryIds: [3],
          calendarId: 42,
          birth: { day: 3, month: 1, year: 1 },
          death: null,
          hiddenBirth: true,
          hiddenDeath: false
        }
      ])
      expect(reload).toHaveBeenCalledOnce()
      await vi.waitFor(() => expect(document.activeElement).toBe(inRow("Ysolde", "edit")))
    })

    it("gives the focus to the line where it is now, once its category changes", async () => {
      const { list, reload } = await mountList(cast(), all)
      reload.mockImplementation(async () => {
        const [ysolde, ...others] = cast()
        await list.setProps({ characters: [{ ...ysolde!, categories: [traitors] }, ...others] })
      })
      await openForm()
      byTestId("character-form")!.dispatchEvent(new Event("submit", { cancelable: true }))
      await vi.waitFor(() => expect(byTestId("character-form")).toBeNull())
      expect(groups().at(-1)).toEqual(["Traitors", "Hask, Ysolde"])
      await vi.waitFor(() => expect(document.activeElement).toBe(inRow("Ysolde", "edit")))
    })

    it("gives the focus back to the line it came from, not to the character's first one", async () => {
      const [ysolde, ...others] = cast()
      await mountList([{ ...ysolde!, categories: [unused, sailors] }, ...others], all)
      const buttons = () =>
        allByTestId("character-row-delete").filter((button) =>
          button.getAttribute("aria-label")!.includes("Ysolde")
        )
      await click(buttons()[1]!)
      await vi.waitFor(() => expect(byTestId("character-delete-dialog")).not.toBeNull())
      ;[...document.querySelectorAll<HTMLElement>('[role="alertdialog"] button')]
        .find((button) => text(button) === "Cancel")!
        .click()
      await vi.waitFor(() => expect(byTestId("character-delete-dialog")).toBeNull())
      await vi.waitFor(() => expect(document.activeElement).toBe(buttons()[1]))
    })

    it("says when the character cannot be loaded, and opens no form", async () => {
      await mountList(cast(), all)
      found = () => {
        throw createError({ statusCode: 500 })
      }
      await click(inRow("Ysolde", "edit"))
      await vi.waitFor(() =>
        expect(toasts()).toEqual(["This character could not be loaded. Try again."])
      )
      expect(byTestId("character-form")).toBeNull()
      expect(inRow("Ysolde", "edit")!.getAttribute("aria-busy")).toBe("false")
    })

    it("offers no edit without the world's calendars, which the dates need", async () => {
      await mountList(cast(), { ...all, calendars: undefined })
      expect(inRow("Ysolde", "edit")).toBeNull()
      expect(inRow("Ysolde", "delete")).not.toBeNull()
    })

    it("deletes a character, then goes back to the start of the list", async () => {
      const { list, reload } = await mountList(cast(), all)
      reload.mockImplementation(() => list.setProps({ characters: cast().slice(1) }))
      await click(inRow("Ysolde", "delete"))
      await vi.waitFor(() => expect(byTestId("character-delete-dialog")).not.toBeNull())
      byTestId("character-delete-dialog")!.dispatchEvent(new Event("submit", { cancelable: true }))
      await vi.waitFor(() => expect(names()).toEqual(["Tobin", "Ana", "Hask"]))
      expect(toasts()).toEqual(["Ysolde was deleted."])
      await vi.waitFor(() => expect(document.activeElement).toBe(byTestId("characters-select-all")))
    })

    it("gives the focus back to the bin when the deletion is cancelled", async () => {
      const { reload } = await mountList(cast(), all)
      await click(inRow("Ysolde", "delete"))
      await vi.waitFor(() => expect(byTestId("character-delete-dialog")).not.toBeNull())
      await click(byTestId("character-delete-dialog")!.querySelector("button"))
      await vi.waitFor(() => expect(document.activeElement).toBe(inRow("Ysolde", "delete")))
      expect(reload).not.toHaveBeenCalled()
    })
  })
})

describe("the pages of a world", () => {
  let answer: () => object
  const asked: unknown[] = []

  async function mountPage(page: typeof WorldPage | typeof CharactersPage, viewer = GM_ID) {
    const id = ++nextId
    asked.length = 0
    user.value = claims(viewer)
    registerEndpoint("/api/worlds/query", () => ({
      data: { id, name: "Léïm", gmId: GM_ID, state: "published" }
    }))
    registerEndpoint("/api/calendars/query", () => ({ data: [calendar({ isMain: true })] }))
    registerEndpoint("/api/characters/query", (event) => {
      asked.push(getQuery(event))
      return answer()
    })
    mounted = await mountSuspended(page, {
      route: `/my/worlds/${id}${page === CharactersPage ? "/characters" : ""}`,
      attachTo: document.body
    })
    await flushPromises()
    return id
  }
  const openNew = async () => {
    byTestId("character-new")!.click()
    await vi.waitFor(() => expect(byTestId("character-form")).not.toBeNull())
  }

  it("shows the last characters edited on the world's page, three on a phone", async () => {
    answer = () => ({ data: many(6), count: 8 })
    const id = await mountPage(WorldPage)
    await vi.waitFor(() => expect(cards()).toHaveLength(6))

    expect(asked).toEqual([{ worldId: String(id), latest: "6" }])
    const hidden = allByTestId("character-card").map((card) =>
      card.closest("li")!.classList.contains("max-lg:hidden")
    )
    expect(hidden).toEqual([false, false, false, true, true, true])
    const all = byTestId("list-section-all")!
    expect(text(all)).toBe("See all 8 characters")
    expect(all.getAttribute("href")).toBe(`/my/worlds/${id}/characters`)
    expect(allByTestId("character-new")).toHaveLength(1)
    expect(byTestId("card-empty")).toBeNull()
  })

  it("only offers a new character in a world without any", async () => {
    answer = () => ({ data: [], count: 0 })
    await mountPage(WorldPage)
    await vi.waitFor(() => expect(byTestId("character-new")).not.toBeNull())
    expect(byTestId("list-section-all")).toBeNull()
    expect(allByTestId("character-new")).toHaveLength(1)
    expect(text(byTestId("card-empty"))).toContain("This world has no characters yet.")
    await openNew()
    expect(text(document.querySelector('[role="alertdialog"] h2'))).toBe("New character")
    expect(text(byTestId("character-save"))).toBe("Create the character")
  })

  it("says so when the characters cannot be loaded, and leaves the calendars", async () => {
    answer = () => {
      throw createError({ statusCode: 500 })
    }
    await mountPage(WorldPage)
    await vi.waitFor(() =>
      expect(text(byTestId("world-characters"))).toContain("Your characters could not be loaded.")
    )
    expect(document.querySelector("#calendar-42")).not.toBeNull()
    expect(byTestId("character-new")).not.toBeNull()
  })

  it("keeps the characters to the GM", async () => {
    answer = () => ({ data: many(5), count: 5 })
    await mountPage(WorldPage, OTHER_USER_ID)
    await vi.waitFor(() => expect(document.querySelector("#calendar-42")).not.toBeNull())
    expect(byTestId("world-characters")).toBeNull()
    mounted!.unmount()

    await mountPage(CharactersPage, OTHER_USER_ID)
    expect(byTestId("world-not-found")).not.toBeNull()
    expect(names()).toEqual([])
  })

  it("lists every character on their own page, or says there is none", async () => {
    answer = () => ({ data: many(5) })
    const id = await mountPage(CharactersPage)
    expect(names()).toHaveLength(5)
    expect(asked).toEqual([{ worldId: String(id) }])
    await openNew()
    mounted!.unmount()

    answer = () => ({ data: [] })
    await mountPage(CharactersPage)
    expect(text(byTestId("card-empty"))).toBe("This world has no characters yet. Import characters")
    expect(byTestId("characters-search")).toBeNull()
    expect(byTestId("character-new")).not.toBeNull()
  })

  async function openMenu() {
    const menu = byTestId("characters-menu")!
    expect(menu.getAttribute("aria-label")).toBe("Import or export")
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
    await vi.waitFor(() => expect(byTestId("characters-import-open")).not.toBeNull())
  }
  const dialogTitle = () => text(document.querySelector('[role="dialog"] h2'))

  it("exports them all from the menu", async () => {
    answer = () => ({ data: many(5) })
    await mountPage(CharactersPage)
    await openMenu()
    byTestId("characters-export-all")!.click()
    await vi.waitFor(() => expect(byTestId("characters-export")).not.toBeNull())
    expect(dialogTitle()).toBe("Export 5 characters")
    expect(byTestId("characters-export-left-out")).toBeNull()
  })

  it("imports from the menu, and from an empty page, which has nothing to export", async () => {
    answer = () => ({ data: many(5) })
    await mountPage(CharactersPage)
    await openMenu()
    byTestId("characters-import-open")!.click()
    await vi.waitFor(() => expect(byTestId("characters-import")).not.toBeNull())
    expect(dialogTitle()).toBe("Import characters")
    mounted!.unmount()
    document.body.innerHTML = ""

    answer = () => ({ data: [] })
    await mountPage(CharactersPage)
    await openMenu()
    expect(byTestId("characters-export-all")).toBeNull()
    byTestId("characters-import-empty")!.click()
    await vi.waitFor(() => expect(byTestId("characters-import")).not.toBeNull())
  })
})
