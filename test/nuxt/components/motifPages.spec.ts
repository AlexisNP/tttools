import { afterEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import type { World } from "@@/models/World"
import ErrorPage from "~/error.vue"
import ExplorePage from "~/pages/explore.vue"
import WorldPage from "~/pages/my/worlds/[id].vue"
import { calendar, claims, GM_ID } from "../fixtures"
import { byTestId, text } from "../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

let mounted: { unmount: () => void } | undefined
let nextId = 700

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  user.value = null
})

describe("world page", () => {
  async function mountWorld(data: Partial<World> | null) {
    const id = ++nextId
    user.value = claims(GM_ID)
    registerEndpoint("/api/worlds/query", () => ({
      data: data && { id, name: "The Shattered Coast", gmId: GM_ID, state: "published", ...data }
    }))
    registerEndpoint("/api/calendars/query", () => ({
      data: [30, 12].map((count, index) => calendar({ id: index + 1, eventNb: [{ count }] }))
    }))
    const page = await mountSuspended(WorldPage, {
      route: `/my/worlds/${id}`,
      attachTo: document.body
    })
    mounted = page
    await flushPromises()
    return page
  }

  it("has the pines header, with its state and events, when it has no banner", async () => {
    const page = await mountWorld({ scene: "pines" })

    const band = byTestId("scene-band-pines")!
    expect(band.querySelector("h1")!.textContent!.trim()).toBe("The Shattered Coast")
    expect(band.querySelector('[data-testid="world-edit"]')).not.toBeNull()
    await vi.waitFor(() =>
      expect(text(byTestId("world-meta"))).toBe("Published, 42 available events")
    )
    expect(page.findAll("h1")).toHaveLength(1)
  })

  it("keeps the plain header with a banner, or a landscape without a wide drawing", async () => {
    for (const data of [{ scene: "pines", bannerPath: "1/a.webp" }, { scene: "tide" }] as const) {
      const page = await mountWorld(data)

      expect(byTestId("scene-band-pines")).toBeNull()
      expect(page.findAll("h1").map((title) => title.text())).toEqual(["The Shattered Coast"])
      expect(page.findAll('[data-testid="world-edit"]')).toHaveLength(1)
      page.unmount()
      mounted = undefined
    }
  })

  it("shows the pattern when the world is not found", async () => {
    const page = await mountWorld(null)

    expect(byTestId("scene-pattern")!.querySelector("h1")!.textContent!.trim()).toBe(
      "World not found"
    )
    expect(page.find('a[href="/my"]').exists()).toBe(true)
    expect(page.findAll("h2")).toHaveLength(0)
  })
})

describe("explore page", () => {
  it("has its header, and each card its world's landscape", async () => {
    registerEndpoint("/api/calendars/query", () => ({
      data: (["camp", "tide"] as const).map((scene, index) =>
        calendar({ id: index + 1, shortId: scene, world: { id: 1, name: "Léïm", scene } })
      )
    }))
    const page = await mountSuspended(ExplorePage, { route: "/explore", attachTo: document.body })
    mounted = page

    expect(byTestId("scene-band-explore")!.querySelector("h1")!.textContent!.trim()).toBe(
      "Explore worlds"
    )
    await vi.waitFor(() =>
      expect(page.findAll("li [data-scene]").map((foot) => foot.attributes("data-scene"))).toEqual([
        "camp",
        "tide"
      ])
    )
  })
})

describe("error page", () => {
  it("shows the pattern, a title and the way home", async () => {
    const page = await mountSuspended(ErrorPage, {
      props: { error: { statusCode: 404 } as never },
      attachTo: document.body
    })
    mounted = page

    expect(byTestId("scene-pattern")).not.toBeNull()
    expect(page.get("h1").text()).toBe("Page not found")
    expect(page.get("a").attributes("href")).toBe("/")
  })
})
