import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError } from "h3"
import ProjectsPage from "~/pages/my/index.vue"
import { CardLoading, WorldPreviewCard } from "#components"
import { claims, GM_ID } from "../../fixtures"
import { byTestId, text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

let page: Awaited<ReturnType<typeof mountSuspended>> | undefined
let names: string[] = []
let answers: (() => void)[] = []
let isFailing = false

async function answer() {
  await vi.waitFor(() => expect(answers).toHaveLength(1))
  answers.pop()!()
  await flushPromises()
}

const cards = () => page!.findAllComponents(WorldPreviewCard)
const isLoading = () => page!.findComponent(CardLoading).exists()

beforeEach(async () => {
  user.value = claims(GM_ID)
  names = ["Léïm", "The Shattered Coast"]
  answers = []
  isFailing = false
  clearNuxtData("user-worlds")
  registerEndpoint("/api/worlds/query", async () => {
    if (isFailing) throw createError({ statusCode: 500 })
    await new Promise<void>((resolve) => answers.push(resolve))
    return {
      data: names.map((name, index) => ({ id: index + 1, name, gmId: GM_ID, state: "published" }))
    }
  })
  page = await mountSuspended(ProjectsPage, { route: "/my", attachTo: document.body })
})

afterEach(() => {
  page?.unmount()
  page = undefined
  document.body.innerHTML = ""
  user.value = null
})

describe("projects page", () => {
  it("shows a loading card until the worlds arrive", async () => {
    await vi.waitFor(() => expect(isLoading()).toBe(true))
    expect(cards()).toHaveLength(0)

    await answer()

    await vi.waitFor(() => expect(cards()).toHaveLength(2))
    expect(isLoading()).toBe(false)
  })

  it("keeps its cards and the focus while the worlds reload", async () => {
    await answer()
    await vi.waitFor(() => expect(cards()).toHaveLength(2))
    const link = cards()[0]!.find("a").element
    link.focus()

    names = ["Léïm, renamed", "The Shattered Coast", "Low Harbour"]
    const reload = refreshNuxtData("user-worlds")
    await vi.waitFor(() => expect(answers).toHaveLength(1))
    await flushPromises()
    expect(isLoading()).toBe(false)
    expect(cards()).toHaveLength(2)

    await answer()
    await reload
    await vi.waitFor(() => expect(cards()).toHaveLength(3))
    expect(cards()[0]!.text()).toContain("Léïm, renamed")
    expect(cards()[0]!.find("a").element).toBe(link)
    expect(document.activeElement).toBe(link)
  })

  it("has its add button by the title, or in the sheet when there is no world", async () => {
    await answer()
    await vi.waitFor(() => expect(cards()).toHaveLength(2))
    const add = () => page!.findAll('[data-testid="world-add"]')
    expect(add()).toHaveLength(1)
    expect(add()[0]!.text()).toBe("Add a world")
    expect(add()[0]!.element.closest("ul")).toBeNull()

    names = []
    const reload = refreshNuxtData("user-worlds")
    await answer()
    await reload
    await vi.waitFor(() =>
      expect(text(byTestId("card-empty"))).toContain("You have no worlds yet.")
    )
    expect(add()).toHaveLength(1)
    expect(byTestId("card-empty")!.contains(add()[0]!.element)).toBe(true)
    await add()[0]!.trigger("click")
    await vi.waitFor(() => expect(document.querySelector("#new-world-name")).not.toBeNull())
  })

  it("says when the worlds cannot load, and shows them once they do", async () => {
    await answer()
    clearNuxtData("user-worlds")
    isFailing = true
    await refreshNuxtData("user-worlds")
    await vi.waitFor(() =>
      expect(text(byTestId("card-error"))).toContain("Your worlds could not be loaded.")
    )
    expect(isLoading()).toBe(false)

    isFailing = false
    const reload = refreshNuxtData("user-worlds")
    await answer()
    await reload
    await vi.waitFor(() => expect(cards()).toHaveLength(2))
    expect(byTestId("card-error")).toBeNull()
  })
})
