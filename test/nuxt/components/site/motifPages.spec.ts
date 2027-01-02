import { afterEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError } from "h3"
import type { World } from "@@/models/World"
import ErrorPage from "~/error.vue"
import ExplorePage from "~/pages/explore.vue"
import WorldPage from "~/pages/my/worlds/[id]/index.vue"
import { calendar, claims, GM_ID, OTHER_USER_ID } from "../../fixtures"
import { byTestId, text } from "../../helpers"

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
  async function mountWorld(data: Partial<World> | null, viewerId = GM_ID) {
    const id = ++nextId
    user.value = claims(viewerId)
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

  it("has its landscape's header, with its state and events, when it has no banner", async () => {
    const page = await mountWorld({ scene: "tide" })

    const band = byTestId("scene-band-tide")!
    expect(band.querySelector("h1")!.textContent!.trim()).toBe("The Shattered Coast")
    expect(band.querySelector('[data-testid="world-edit"]')).not.toBeNull()
    await vi.waitFor(() => expect(text(byTestId("world-meta"))).toBe("Public, 42 available events"))
    expect(page.findAll("h1")).toHaveLength(1)
  })

  it("has the pines header when it has no landscape", async () => {
    await mountWorld({})

    expect(byTestId("scene-band-pines")).not.toBeNull()
  })

  it("keeps the plain header with a banner", async () => {
    const page = await mountWorld({ scene: "tide", bannerPath: "1/a.webp" })

    expect(document.querySelector('[data-testid^="scene-band-"]')).toBeNull()
    expect(page.findAll("h1").map((title) => title.text())).toEqual(["The Shattered Coast"])
    expect(page.findAll('[data-testid="world-edit"]')).toHaveLength(1)
  })

  it.each([{ scene: "tide" as const }, { bannerPath: "1/a.webp" }])(
    "has no edit button for someone who does not own the world (%o)",
    async (data) => {
      const page = await mountWorld(data, OTHER_USER_ID)

      expect(page.get("h1").text()).toBe("The Shattered Coast")
      expect(page.find('[data-testid="world-edit"]').exists()).toBe(false)
    }
  )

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

  it("says when its calendars cannot load", async () => {
    clearNuxtData("explore-calendars")
    registerEndpoint("/api/calendars/query", () => {
      throw createError({ statusCode: 500 })
    })
    mounted = await mountSuspended(ExplorePage, { route: "/explore", attachTo: document.body })
    await vi.waitFor(() =>
      expect(text(byTestId("card-error"))).toContain("Reload the page to try again.")
    )
    expect(text(document.body)).not.toContain("No calendar is listed yet.")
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
