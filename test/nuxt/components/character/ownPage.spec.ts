import { afterEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createError, readBody } from "h3"
import type { VueWrapper } from "@vue/test-utils"
import { CharacterProfile } from "#components"
import type { Character } from "@@/models/Characters"
import OwnPage from "~/pages/my/characters/[id].vue"
import { claims, GM_ID } from "../../fixtures"
import { byTestId, text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

const requests: unknown[] = []
let failing: "characters" | "calendars" | null = null
let failure = 500
const answer = (name: typeof failing, data: unknown) => {
  if (failing === name) throw createError({ statusCode: failure })
  return { data }
}
registerEndpoint("/api/calendars/query", () => answer("calendars", []))
registerEndpoint("/api/moderation/request-review", {
  method: "POST",
  handler: async (event) => {
    requests.push(await readBody(event))
    return { id: 1, action: "request_review", createdAt: "2026-03-05T10:00:00Z" }
  }
})

const hidden = { hiddenAt: "2026-03-04T10:00:00Z", note: "<p>No <strong>ads</strong>.</p>" }
const world = { id: 7, name: "Léïm", gmId: GM_ID, state: "published" as const }

let mounted: { unmount: () => void } | undefined
let nextId = 100
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  requests.length = 0
  failing = null
  failure = 500
})

async function mountPage(overrides: Partial<Character> = {}, query = "") {
  const id = ++nextId
  user.value = claims(GM_ID)
  registerEndpoint("/api/characters/query", () =>
    answer("characters", {
      id,
      shortId: `own${id}`,
      name: "Ysolde Marrow",
      hidden: false,
      worldId: 7,
      calendarId: null,
      birth: null,
      death: null,
      sections: [],
      world,
      ...overrides
    })
  )
  mounted = await mountSuspended(OwnPage, {
    route: `/my/characters/${id}${query}`,
    attachTo: document.body
  })
  return id
}

const requestButton = () => byTestId<HTMLButtonElement>("moderation-notice-request")!

describe("a character's page for its GM", () => {
  it("offers the link of a public character, without a notice", async () => {
    await mountPage()
    expect(byTestId("character-status")).not.toBeNull()
    expect(byTestId("character-copy-link")).not.toBeNull()
    expect(byTestId("moderation-notice-character")).toBeNull()
  })

  it("exports the character, once its section is saved", async () => {
    await mountPage()
    const button = byTestId<HTMLButtonElement>("character-export")!
    expect(button.disabled).toBe(false)
    button.click()
    await vi.waitFor(() => expect(byTestId("characters-export")).not.toBeNull())
    expect(text(document.querySelector('[role="dialog"] h2'))).toBe("Export 1 character")

    const profile = (mounted as VueWrapper).findComponent(CharacterProfile)
    profile.vm.$emit("update:unsaved", true)
    await vi.waitFor(() => expect(button.disabled).toBe(true))
  })

  it("lists the relationships beside the facts, and keeps a change", async () => {
    registerEndpoint("/api/characters/relationships/1", {
      method: "PATCH",
      handler: () => ({ ...sister, hidden: true })
    })
    const sister = {
      id: 1,
      name: "big sister",
      hidden: false,
      target: { type: "character" as const, id: 8, shortId: "i", name: "Ilse", isPrivate: false }
    }
    await mountPage({ relationships: [sister] })
    expect(byTestId("character-relationships")!.closest("aside")).not.toBeNull()
    expect(byTestId("character-relationship-mark")).toBeNull()

    byTestId("character-relationship-menu")!.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true })
    )
    await vi.waitFor(() => expect(byTestId("character-relationship-toggle")).not.toBeNull())
    byTestId("character-relationship-toggle")!.click()
    await vi.waitFor(() =>
      expect(text(byTestId("character-relationship-mark"))).toBe("Hidden from visitors")
    )
  })

  it("says a public character is private when its category is, and offers no link", async () => {
    await mountPage({ categories: [{ id: 4, name: "traitors", hidden: true }] })
    expect(text(byTestId("character-status"))).toBe(
      "Private, because one of its categories is private"
    )
    expect(byTestId("character-copy-link")).toBeNull()
  })

  it("says which category is hidden from visitors, on a character who stays public", async () => {
    await mountPage({
      categories: [
        { id: 3, name: "merchants" },
        { id: 4, name: "rebels", secret: true },
        { id: 5, name: "sailors" }
      ]
    })
    expect([...byTestId("character-category")!.querySelectorAll("dd")].map(text)).toEqual([
      "Merchants",
      "Rebels",
      "Hidden from visitors",
      "Sailors"
    ])
    expect(text(byTestId("character-status"))).toBe("Public")
    expect(byTestId("character-copy-link")).not.toBeNull()
  })

  it("says a private character is private, whatever its category", async () => {
    await mountPage({ hidden: true, categories: [{ id: 4, name: "traitors", hidden: true }] })
    expect(text(byTestId("character-status"))).toBe("Private")
    expect(byTestId("character-copy-link")).toBeNull()
  })

  it("opens the form when the address asks for it, once, then focuses the Edit button", async () => {
    const id = await mountPage({}, "?edit=1")
    const form = () => byTestId("character-name")
    await vi.waitFor(() => expect(form()).not.toBeNull())
    await vi.waitFor(() => expect(useRoute().fullPath).toBe(`/my/characters/${id}`))

    document.querySelector<HTMLElement>('button[aria-label="Close"]')!.click()
    await vi.waitFor(() => expect(form()).toBeNull())
    await vi.waitFor(() => expect(document.activeElement).toBe(byTestId("character-edit")))
  })

  it("keeps the form closed without it", async () => {
    await mountPage()
    expect(byTestId("character-name")).toBeNull()
  })

  it.each(["characters", "calendars"] as const)(
    "shows an error, not a character without its dates, when the %s cannot load",
    async (name) => {
      failing = name
      const captured = vi.fn()
      const stop = useNuxtApp().hook("vue:error", captured)
      await mountPage()
      stop()
      expect(captured.mock.calls[0]?.[0]).toMatchObject({ statusCode: 500, fatal: true })
      expect(byTestId("character-edit")).toBeNull()
      expect(byTestId("character-not-found")).toBeNull()
    }
  )

  it("is not found at an address that is not a number", async () => {
    failing = "characters"
    failure = 400
    await mountPage()
    expect(byTestId("character-not-found")).not.toBeNull()
  })

  it("says why moderation hid the character, and asks for one review", async () => {
    const id = await mountPage({ moderation: hidden })
    const notice = byTestId("moderation-notice-character")
    expect(text(notice)).toContain("This character is hidden by moderation")
    expect(text(notice)).toContain("Only you can see it.")
    expect(byTestId("moderation-notice-note")!.querySelector("strong")).not.toBeNull()
    expect(byTestId("character-status")).toBeNull()
    expect(byTestId("character-copy-link")).toBeNull()

    requestButton().click()
    await vi.waitFor(() => expect(requestButton().disabled).toBe(true))
    expect(text(notice)).toContain("A moderator will answer here.")
    expect(requests).toEqual([{ target: "character", targetId: id }])
  })

  it("shows its world's notice, and asks for the review of the world", async () => {
    await mountPage({ world: { ...world, moderation: hidden } })
    expect(text(byTestId("moderation-notice-world"))).toContain(
      "Only you can see it and everything in it."
    )
    expect(byTestId("character-copy-link")).toBeNull()

    requestButton().click()
    await vi.waitFor(() => expect(requestButton().disabled).toBe(true))
    expect(requests).toEqual([{ target: "world", targetId: 7 }])
  })
})
