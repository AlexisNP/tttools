import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { WorldBanner, WorldPreviewCard } from "#components"
import type { World } from "@@/models/World"
import { GM_ID } from "../../fixtures"

afterEach(() => {
  document.body.innerHTML = ""
})

const world = (overrides: Partial<World> = {}): World => ({
  id: 1,
  name: "Léïm",
  description: "<p>A world</p>",
  color: "emerald",
  state: "draft",
  gmId: GM_ID,
  createdAt: "2026-12-01T10:00:00Z",
  ...overrides
})

describe("world banner", () => {
  const mountBanner = (path = "1/a.webp", variant: "page" | "card" = "page") =>
    mountSuspended(WorldBanner, { props: { path, variant } })

  it("shows the image of the path, from the public bucket, as decoration", async () => {
    const wrapper = await mountBanner()
    const img = wrapper.get("img")

    expect(img.attributes("src")).toBe(
      "http://supabase.test/storage/v1/object/public/world-banners/1/a.webp"
    )
    expect(img.attributes("alt")).toBe("")
  })

  it("fades in once the image has loaded", async () => {
    const wrapper = await mountBanner()
    const img = wrapper.get("img")
    expect(img.classes()).toContain("opacity-0")
    expect(img.classes()).not.toContain("opacity-75")

    await img.trigger("load")

    // Toned down once shown, so the header's text on its faded bottom stays readable
    expect(img.classes()).toContain("opacity-75")
    expect(img.classes()).not.toContain("opacity-0")
  })

  it("fades in again for a new banner", async () => {
    const wrapper = await mountBanner()
    await wrapper.get("img").trigger("load")

    await wrapper.setProps({ path: "1/b.webp" })

    expect(wrapper.get("img").attributes("src")).toContain("/world-banners/1/b.webp")
    expect(wrapper.get("img").classes()).toContain("opacity-0")
  })

  it("shows nothing when the image cannot be loaded", async () => {
    const wrapper = await mountBanner()

    await wrapper.get("img").trigger("error")

    expect(wrapper.find('[data-testid="world-banner"]').exists()).toBe(false)
  })

  it("loads card banners lazily, and the page banner first", async () => {
    expect((await mountBanner("1/a.webp", "card")).get("img").attributes("loading")).toBe("lazy")
    const page = (await mountBanner("1/a.webp", "page")).get("img")
    expect(page.attributes("loading")).toBe("eager")
    expect(page.attributes("fetchpriority")).toBe("high")
  })
})

describe("world card", () => {
  it("has a banner header only when the world has a banner", async () => {
    const without = await mountSuspended(WorldPreviewCard, { props: { world: world() } })
    expect(without.find('[data-testid="world-banner"]').exists()).toBe(false)

    const withBanner = await mountSuspended(WorldPreviewCard, {
      props: { world: world({ bannerPath: "1/a.webp" }) }
    })
    expect(withBanner.get('[data-testid="world-banner"] img').attributes("src")).toContain(
      "/world-banners/1/a.webp"
    )
  })

  it("names its full-card link after the world", async () => {
    const card = await mountSuspended(WorldPreviewCard, { props: { world: world() } })

    const link = card.get('a[href="/my/worlds/1"]')
    expect(link.text()).toBe("")
    expect(link.attributes("aria-label")).toBe("Léïm")
  })

  it("names its edit and delete buttons after the world", async () => {
    const card = await mountSuspended(WorldPreviewCard, { props: { world: world() } })
    // They only show on hover or focus
    await card.trigger("mouseenter")

    const edit = card.get('[data-testid="world-card-edit"]')
    const remove = card.get('[data-testid="world-card-delete"]')
    expect(edit.attributes("aria-label")).toBe('Edit "Léïm"')
    expect(remove.attributes("aria-label")).toBe('Delete "Léïm"')

    await edit.trigger("click")
    await remove.trigger("click")
    expect(card.emitted("on-edit")).toHaveLength(1)
    expect(card.emitted("on-delete")).toHaveLength(1)
  })
})
