import { afterEach, describe, expect, it, vi } from "vitest"
import {
  mockComponent,
  mockNuxtImport,
  mountSuspended,
  registerEndpoint
} from "@nuxt/test-utils/runtime"
import type { MapItem, RelationshipMap } from "@@/models/RelationshipMaps"
import MapPage from "~/pages/maps/[id].vue"
import { claims, GM_ID, OTHER_USER_ID } from "../../fixtures"
import { allByTestId, byTestId, text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)
mockComponent("MapCanvas", async () => {
  const { defineComponent, h } = await import("vue")
  return defineComponent({
    props: { items: Array, relationships: Array, readOnly: Boolean },
    setup: (props) => () =>
      h("div", { "data-testid": "canvas" }, `${props.items?.length} ${props.readOnly}`)
  })
})

const items: MapItem[] = [
  {
    target: { type: "character", id: 1, shortId: "ilse", name: "Ilse", isPrivate: false },
    x: 0,
    y: 0
  },
  {
    target: { type: "character", id: 2, shortId: "mira", name: "Mira", isPrivate: false },
    x: 9,
    y: 0
  },
  { target: { type: "category", id: 1, name: "rebels", isPrivate: false }, x: 0, y: 9 }
]

let mounted: { unmount: () => void } | undefined
let nextId = 0
async function mountPage(overrides: Partial<RelationshipMap> | null, viewer?: string) {
  const shortId = `map${++nextId}`
  user.value = viewer ? claims(viewer) : null
  registerEndpoint("/api/maps/query", () => ({
    data: overrides && {
      id: 5,
      shortId,
      name: "Crew and rivals",
      hidden: false,
      world: { id: 7, name: "Léïm", gmId: GM_ID, authorName: "Tarn Hollow" },
      items,
      relationships: [
        { id: 1, name: "big sister", hidden: false, sourceId: 2, target: items[0]!.target },
        { id: 2, name: "mentor", hidden: false, sourceId: 2, target: items[0]!.target },
        { id: 3, name: "supporter", hidden: false, sourceId: 2, target: items[2]!.target }
      ],
      ...overrides
    }
  }))
  mounted = await mountSuspended(MapPage, { route: `/maps/${shortId}`, attachTo: document.body })
}
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
})

describe("a map's public page", () => {
  it("shows the drawing, read only, and the same relationships as a list", async () => {
    await mountPage({})
    expect(text(document.querySelector("h1"))).toBe("Crew and rivals")
    expect(text(byTestId("map-author"))).toBe("By Tarn Hollow, in Léïm")
    await vi.waitFor(() => expect(text(byTestId("canvas"))).toBe("3 true"))
    expect(
      allByTestId("map-list-item").map((row) => [...row.querySelectorAll("p")].map(text))
    ).toEqual([["Mira", "Ilse (big sister, mentor), Rebels (supporter)"], ["Ilse"], ["Rebels"]])
    expect(
      [...byTestId("map-list")!.querySelectorAll("a")].map((link) => link.getAttribute("href"))
    ).toEqual(["/characters/mira", "/characters/ilse"])
    expect(byTestId("map-own")).toBeNull()
  })

  it("lets everyone but its GM report its world", async () => {
    await mountPage({}, OTHER_USER_ID)
    const button = byTestId("report-world")!
    expect(button.getAttribute("aria-label")).toBe("Report its world")
    button.click()
    await vi.waitFor(() => expect(text(document.body)).toContain("Report this world"))
    useModeration().closeReport()
    mounted!.unmount()

    await mountPage({}, GM_ID)
    expect(byTestId("report-world")).toBeNull()
    expect(byTestId("map-own")!.querySelector("a")!.getAttribute("href")).toBe("/my/maps/5")
  })

  it("says when there is nothing visitors can see", async () => {
    await mountPage({ items: [], relationships: [] })
    expect(byTestId("map-nothing")).not.toBeNull()
    expect(byTestId("map-list")).toBeNull()
    expect(byTestId("map-drawing")).toBeNull()
  })

  it("says a missing or private map is not found", async () => {
    await mountPage(null, GM_ID)
    expect(text(document.querySelector("h1"))).toBe("Map not found")
    expect(byTestId("map-not-found")).not.toBeNull()
  })
})
