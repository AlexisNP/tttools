import { afterEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import type { Character } from "@@/models/Characters"
import PublicPage from "~/pages/characters/[id].vue"
import { calendar, claims, GM_ID, OTHER_USER_ID } from "../../fixtures"
import { allByTestId, byTestId, text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

let mounted: { unmount: () => void } | undefined
let nextId = 0
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  user.value = null
})

async function mountPage(overrides: Partial<Character> | null, viewer?: string) {
  const shortId = `public${++nextId}`
  user.value = viewer ? claims(viewer) : null
  registerEndpoint("/api/characters/query", () => ({
    data: overrides && {
      id: 7,
      shortId,
      name: "Ysolde Marrow",
      hidden: false,
      calendarId: 42,
      calendar: calendar({ shortId: "tides", events: undefined, categories: undefined }),
      birth: { day: 10, month: 1, year: -28 },
      death: null,
      sections: [{ id: 1, title: "Story", content: "<p>Born on a barge.</p>", hidden: false }],
      world: { id: 7, name: "Léïm", gmId: GM_ID, authorName: "Tarn Hollow" },
      ...overrides
    }
  }))
  mounted = await mountSuspended(PublicPage, {
    route: `/characters/${shortId}`,
    attachTo: document.body
  })
}

describe("a character's public page", () => {
  it("shows the character, its author and its calendar, with nothing to edit", async () => {
    await mountPage({}, OTHER_USER_ID)
    expect(text(document.querySelector("h1"))).toBe("Ysolde Marrow")
    expect(text(byTestId("character-author"))).toBe("By Tarn Hollow, in Léïm")
    expect(byTestId("author-link")!.getAttribute("href")).toBe(`/users/${GM_ID}`)
    expect(text(byTestId("character-born"))).toBe("Born10 Secundo -28")
    expect(text(byTestId("character-age"))).toBe("Age33 years")
    expect(byTestId("character-calendar")!.querySelector("a")!.getAttribute("href")).toBe(
      "/calendars/tides"
    )
    expect(allByTestId("character-section")).toHaveLength(1)
    for (const id of ["own", "add-portrait", "section-add", "section-edit", "section-menu"]) {
      expect(byTestId(`character-${id}`), id).toBeNull()
    }
  })

  it("shows the category before the other facts, or alone", async () => {
    const facts = () =>
      [...document.querySelectorAll("dl > div")].map((fact) => fact.getAttribute("data-testid"))
    const category = { id: 3, name: "sailors", color: "blue" as const }
    await mountPage({ categories: [category], pronouns: "she/her" })
    expect(facts().slice(0, 3)).toEqual(
      ["category", "pronouns", "born"].map((f) => `character-${f}`)
    )
    expect(text(byTestId("character-category"))).toBe("CategorySailors")
    mounted!.unmount()

    await mountPage({ categories: [category], birth: null })
    expect(facts()).toEqual(["character-category"])
    mounted!.unmount()

    await mountPage({ categories: [{ id: 4, name: "admirals" }, category] })
    expect(text(byTestId("character-category")!.querySelector("dt"))).toBe("Categories")
    expect([...byTestId("character-category")!.querySelectorAll("dd")].map(text)).toEqual([
      "Admirals",
      "Sailors"
    ])
    expect(byTestId("character-category-hidden")).toBeNull()
  })

  it("lets everyone but its GM report it", async () => {
    await mountPage({}, OTHER_USER_ID)
    const button = byTestId("report-character")!
    expect(text(button)).toBe("Report")
    expect(button.getAttribute("aria-label")).toBe("Report the character")
    button.click()
    await vi.waitFor(() => expect(text(document.body)).toContain("Report this character"))
    useModeration().closeReport()
    mounted!.unmount()

    await mountPage({}, GM_ID)
    expect(byTestId("report-character")).toBeNull()
  })

  it("lists the relationships beside the facts, and says nothing when there is none", async () => {
    await mountPage({
      relationships: [
        {
          id: 1,
          name: "big sister",
          hidden: false,
          target: { type: "character", id: 8, shortId: "ilse", name: "Ilse", isPrivate: false }
        }
      ]
    })
    const list = byTestId("character-relationships")!
    expect(list.closest("aside")).not.toBeNull()
    expect(text(list.querySelector("h2"))).toBe("Relationships")
    expect(list.querySelector("a")!.getAttribute("href")).toBe("/characters/ilse")
    expect(byTestId("character-relationship-menu")).toBeNull()
    mounted!.unmount()

    await mountPage({ relationships: [] })
    expect(byTestId("character-relationships")).toBeNull()
  })

  it("shows the year only when the calendar is private", async () => {
    await mountPage({ calendar: null, calendarId: 43 })
    expect(text(byTestId("character-born"))).toBe("Born-28")
    expect(byTestId("character-age")).toBeNull()
    expect(byTestId("character-calendar")).toBeNull()
  })

  it("leads its GM back to editing", async () => {
    await mountPage({}, GM_ID)
    expect(byTestId("character-own")!.querySelector("a")!.getAttribute("href")).toBe(
      "/my/characters/7"
    )
  })

  it("says a missing or private character is not found", async () => {
    await mountPage(null, GM_ID)
    expect(text(document.querySelector("h1"))).toBe("Character not found")
    expect(byTestId("character-profile")).toBeNull()
  })
})
