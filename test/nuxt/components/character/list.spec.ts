import { afterEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, getQuery } from "h3"
import { CharacterList } from "#components"
import type { Character } from "@@/models/Characters"
import { Select } from "~/components/ui/select"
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
const count = () => text(byTestId("characters-count"))

describe("the list of a world's characters", () => {
  async function mountList(characters: Character[], query = "") {
    user.value = claims(GM_ID)
    const list = await mountSuspended(CharacterList, {
      props: { characters, gmId: GM_ID },
      route: `/my/worlds/7/characters${query}`,
      attachTo: document.body
    })
    mounted = list
    const [visibility, order] = list.findAllComponents(Select)
    return {
      search: (value: string) => list.get('[data-testid="characters-search"]').setValue(value),
      show: async (value: string) => {
        visibility!.vm.$emit("update:modelValue", value)
        await flushPromises()
      },
      sort: async (value: string) => {
        order!.vm.$emit("update:modelValue", value)
        await flushPromises()
      },
      goTo: async (page: number) => {
        const button = [...byTestId("characters-pagination")!.querySelectorAll("button")].find(
          (item) => text(item) === String(page)
        )!
        button.dispatchEvent(new MouseEvent("click", { bubbles: true }))
        await flushPromises()
      }
    }
  }

  it("goes by name, and links to the GM's page of each", async () => {
    await mountList([character(10), character(2)])
    expect(cards()).toEqual(["Guard 2", "Guard 10"])
    expect(byTestId("character-card")!.querySelector("a")!.getAttribute("href")).toBe(
      "/my/characters/2"
    )
    expect(count()).toBe("2 characters")
    expect(byTestId("characters-pagination")).toBeNull()
  })

  it("filters, counts and sorts", async () => {
    const list = await mountList([
      character(1, { name: "Ana", hidden: true }),
      character(2, { name: "Bo", description: "Smith" }),
      character(3, { name: "Cy" })
    ])
    await list.sort("edit")
    expect(cards()).toEqual(["Cy", "Bo", "Ana"])
    await list.show("private")
    expect(cards()).toEqual(["Ana"])
    expect(count()).toBe("1 of 3 characters")
    await list.search("smith")
    expect(cards()).toEqual([])
    expect(text(byTestId("characters-no-match"))).toBe("No character matches these filters.")
    await list.show("all")
    expect(cards()).toEqual(["Bo"])
  })

  it("has 24 characters a page, kept in the address", async () => {
    const list = await mountList(many(50))
    expect(cards()).toHaveLength(24)
    await list.goTo(3)
    await vi.waitFor(() => expect(cards()).toEqual(["Guard 49", "Guard 50"]))
    expect(useRouter().currentRoute.value.query.page).toBe("3")

    await list.search("guard")
    await vi.waitFor(() => expect(cards()[0]).toBe("Guard 1"))
    expect(useRouter().currentRoute.value.query.page).toBeUndefined()
  })

  it("opens the page of the address, or the closest one", async () => {
    await mountList(many(30), "?page=2")
    expect(cards()).toHaveLength(6)
    mounted!.unmount()
    await mountList(many(30), "?page=99")
    expect(cards()).toHaveLength(6)
    mounted!.unmount()
    await mountList(many(30), "?page=no")
    expect(cards()[0]).toBe("Guard 1")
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
    const trigger = byTestId("character-new")!
    ;(trigger.querySelector("button") ?? trigger).click()
    await vi.waitFor(() => expect(byTestId("character-form")).not.toBeNull())
  }

  it("shows the last characters edited on the world's page, three on a phone", async () => {
    answer = () => ({ data: many(5), count: 8 })
    const id = await mountPage(WorldPage)
    await vi.waitFor(() => expect(cards()).toHaveLength(5))

    expect(asked).toEqual([{ worldId: String(id), latest: "5" }])
    const hidden = allByTestId("character-card").map((card) =>
      card.closest("li")!.classList.contains("max-lg:hidden")
    )
    expect(hidden).toEqual([false, false, false, true, true])
    const all = byTestId("characters-all")!
    expect(text(all)).toBe("See all 8 characters")
    expect(all.getAttribute("href")).toBe(`/my/worlds/${id}/characters`)
  })

  it("only offers a new character in a world without any", async () => {
    answer = () => ({ data: [], count: 0 })
    await mountPage(WorldPage)
    await vi.waitFor(() => expect(byTestId("character-new")).not.toBeNull())
    expect(byTestId("characters-all")).toBeNull()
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
  })

  it("keeps the characters to the GM", async () => {
    answer = () => ({ data: many(5), count: 5 })
    await mountPage(WorldPage, OTHER_USER_ID)
    await vi.waitFor(() => expect(document.querySelector("#calendar-42")).not.toBeNull())
    expect(byTestId("world-characters")).toBeNull()
    mounted!.unmount()

    await mountPage(CharactersPage, OTHER_USER_ID)
    expect(byTestId("world-not-found")).not.toBeNull()
    expect(cards()).toEqual([])
  })

  it("lists every character on their own page, or says there is none", async () => {
    answer = () => ({ data: many(5) })
    const id = await mountPage(CharactersPage)
    expect(cards()).toHaveLength(5)
    expect(asked).toEqual([{ worldId: String(id) }])
    await openNew()
    mounted!.unmount()

    answer = () => ({ data: [] })
    await mountPage(CharactersPage)
    expect(text(byTestId("card-empty"))).toBe("This world has no characters yet.")
    expect(byTestId("characters-search")).toBeNull()
    expect(byTestId("character-new")).not.toBeNull()
  })
})
