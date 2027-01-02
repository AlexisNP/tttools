import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, readBody } from "h3"
import { MapWorldMaps } from "#components"
import { byTestId, allByTestId, text } from "../../helpers"

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))
mockNuxtImport("navigateTo", () => navigate)

const created: unknown[] = []
let failure: { statusCode: number; data?: object } | null = null
let isListFailing = false
let isListEmpty = false
registerEndpoint("/api/maps/create", {
  method: "POST",
  handler: async (event) => {
    const body = await readBody(event)
    created.push(body)
    if (failure) throw createError(failure)
    return { ...body, id: 12, shortId: "new" }
  }
})
registerEndpoint("/api/maps/query", () => {
  if (isListFailing) throw createError({ statusCode: 500 })
  if (isListEmpty) return { data: [] }
  return {
    data: [
      { id: 1, shortId: "a", name: "Crew and rivals", hidden: false, itemNb: 7 },
      { id: 2, shortId: "b", name: "Port-Bas", hidden: true, itemNb: 1 }
    ]
  }
})

let mounted: { unmount: () => void } | undefined
let nextId = 60
async function mountSection() {
  mounted = await mountSuspended(MapWorldMaps, {
    props: { worldId: ++nextId },
    attachTo: document.body
  })
  await vi.waitFor(() => expect(byTestId("world-maps")!.querySelector(".animate-pulse")).toBeNull())
  return nextId
}
async function openForm() {
  await vi.waitFor(() => expect(byTestId("map-new")).not.toBeNull())
  byTestId("map-new")!.click()
  await vi.waitFor(() => expect(byTestId("map-form")).not.toBeNull())
}
async function create(name: string) {
  const input = byTestId<HTMLInputElement>("map-form-name")!
  input.value = name
  input.dispatchEvent(new Event("input"))
  await flushPromises()
  byTestId("map-form")!.dispatchEvent(new Event("submit", { cancelable: true }))
  await flushPromises()
}

beforeEach(() => {
  created.length = 0
  failure = null
  isListFailing = false
  isListEmpty = false
  navigate.mockClear()
})
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
})

describe("the relationship maps of a world", () => {
  it("lists them, private or public, each leading to its editor", async () => {
    await mountSection()
    await vi.waitFor(() => expect(allByTestId("map-card")).toHaveLength(2))
    expect(
      allByTestId("map-card").map((card) => [...card.querySelectorAll("p > span")].map(text))
    ).toEqual([
      ["Public", "7 items"],
      ["Private", "1 item"]
    ])
    expect(document.querySelector('a[href="/my/maps/2"]')!.getAttribute("aria-label")).toBe(
      "Port-Bas"
    )
  })

  it("creates a private map, then opens it", async () => {
    const worldId = await mountSection()
    await openForm()
    expect(text(document.querySelector('[role="alertdialog"] h2'))).toBe("New map")
    expect(text(byTestId("map-form-save"))).toBe("Create the map")
    await create("  ")
    expect(created).toEqual([])
    await create("Allies")
    expect(created).toEqual([{ name: "Allies", hidden: true, worldId }])
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith("/my/maps/12"))
  })

  it("says when the world is full, or when the creation fails", async () => {
    await mountSection()
    await openForm()
    failure = {
      statusCode: 401,
      data: { errors: [{ path: [], code: "too_many_rows", message: "x" }] }
    }
    await create("Allies")
    await vi.waitFor(() =>
      expect(text(byTestId("map-form-error"))).toContain("A world has 50 maps at most.")
    )
    failure = { statusCode: 500 }
    await create("Allies")
    await vi.waitFor(() =>
      expect(text(byTestId("map-form-error"))).toContain("The map could not be saved.")
    )
    expect(navigate).not.toHaveBeenCalled()
  })

  it("says what a map is for in a world without any, next to the button", async () => {
    isListEmpty = true
    await mountSection()
    await vi.waitFor(() =>
      expect(text(byTestId("card-empty"))).toContain("This world has no maps yet.")
    )
    expect(allByTestId("map-new")).toHaveLength(1)
    await openForm()
  })

  it("says when the maps could not be loaded", async () => {
    isListFailing = true
    await mountSection()
    await vi.waitFor(() =>
      expect(text(byTestId("world-maps"))).toContain("Your maps could not be loaded.")
    )
    expect(byTestId("map-new")).toBeNull()
  })
})
