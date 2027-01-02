import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { MapDialogImage } from "#components"
import type { MapItem, MapRelationship } from "@@/models/RelationshipMaps"
import type { MapImageOptions } from "~/utils/character/mapImage"
import { byTestId, spyDownloads, text, type Download } from "../../helpers"

const { drawn, result } = vi.hoisted(() => ({
  drawn: [] as MapImageOptions[],
  result: { scale: 2, fails: false, wait: undefined as Promise<void> | undefined }
}))
vi.mock("~/utils/character/mapImage", () => ({
  makeMapImage: async (options: MapImageOptions) => {
    drawn.push(options)
    const { scale, fails, wait } = result
    await wait
    if (fails) throw new Error("No canvas")
    return { blob: new Blob([`${options.theme} ${options.items.length}`]), scale }
  }
}))

const character = (id: number, name: string, isPrivate = false): MapItem => ({
  target: { type: "character", id, name, isPrivate },
  x: 0,
  y: 0
})
const ilse = character(1, "Ilse")
const mira = character(2, "Mira")
const grey = character(3, "Grey", true)
const link = (id: number, target: MapItem, hidden = false): MapRelationship => ({
  id,
  name: "sister",
  hidden,
  sourceId: 1,
  target: { type: "character", id: target.target.id }
})

let downloads: Download[]
let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined
async function openDialog(
  items: MapItem[],
  relationships: MapRelationship[] = [],
  canArrange = false
) {
  mounted = await mountSuspended(MapDialogImage, {
    props: { open: true, name: "Crew and rivals", world: "Léïm", items, relationships, canArrange },
    attachTo: document.body
  })
  await flushPromises()
}
const click = async (id: string) => {
  byTestId(id)!.click()
  await flushPromises()
}
const canDownload = () => !byTestId<HTMLButtonElement>("map-image-submit")!.disabled

beforeEach(() => {
  downloads = spyDownloads()
  drawn.length = 0
  Object.assign(result, { scale: 2, fails: false, wait: undefined })
})
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  vi.restoreAllMocks()
})

describe("the image of a relationship map", () => {
  it("shows what visitors see at first, then everything with a reminder", async () => {
    await openDialog([ilse, mira, grey], [link(1, mira), link(2, mira, true), link(3, grey)])
    expect(drawn.at(-1)).toMatchObject({ items: [ilse, mira], relationships: [link(1, mira)] })
    expect(text(byTestId("map-image-secrets"))).toBe(
      "1 private character and 1 hidden relationship are not on it."
    )

    await click("map-image-everything")
    expect(drawn.at(-1)!.items).toEqual([ilse, mira, grey])
    expect(drawn.at(-1)!.relationships).toHaveLength(3)
    expect(text(byTestId("map-image-secrets"))).toBe(
      "The image also shows 1 private character and 1 hidden relationship. Keep it to yourself."
    )
    expect(byTestId("map-image-secrets")!.dataset.tone).toBe("warning")

    await click("map-image-everything")
    expect(drawn).toHaveLength(2)

    await mounted!.setProps({ open: false })
    await mounted!.setProps({ open: true })
    await flushPromises()
    expect(drawn.at(-1)!.items).toEqual([ilse, mira])
  })

  it("asks nothing when the map has no secret", async () => {
    await openDialog([ilse, mira], [link(1, mira)])
    expect(byTestId("map-image-scope")).toBeNull()
    expect(drawn).toHaveLength(1)
  })

  it("draws again in the other theme, and downloads what it shows", async () => {
    await openDialog([ilse, mira])
    expect(drawn.at(-1)!.theme).toBe("light")
    await click("map-image-dark")
    expect(drawn.at(-1)!.theme).toBe("dark")
    await click("map-image-submit")
    expect(downloads).toHaveLength(1)
    expect(downloads[0]!.name).toMatch(/^crew-and-rivals-\d{4}-\d{2}-\d{2}\.png$/)
    expect(await downloads[0]!.blob.text()).toBe("dark 2")
    expect(mounted!.emitted("close")).toHaveLength(1)
  })

  it("keeps the last choice when an earlier image is ready after it", async () => {
    let finish = () => {}
    await openDialog([ilse, mira, grey])
    result.wait = new Promise((resolve) => (finish = resolve))
    await click("map-image-everything")
    expect(canDownload()).toBe(false)
    expect(text(byTestId("map-image-drawing"))).toBe("Drawing the image…")
    result.wait = undefined
    await click("map-image-visitors")
    expect(canDownload()).toBe(true)
    finish()
    await flushPromises()
    await click("map-image-submit")
    expect(await downloads[0]!.blob.text()).toBe("light 2")
  })

  it("says when the image cannot be made, and when visitors see nothing", async () => {
    result.fails = true
    await openDialog([ilse, mira])
    expect(text(byTestId("map-image-error"))).toBe("Error: The image could not be made.")
    expect(canDownload()).toBe(false)
    mounted!.unmount()

    result.fails = false
    await openDialog([grey])
    expect(text(byTestId("map-image-nothing"))).toBe("Visitors see nothing on this map.")
    expect(text(byTestId("map-image-secrets"))).toBe("1 private character is not on it.")
    expect(canDownload()).toBe(false)
    await click("map-image-everything")
    expect(canDownload()).toBe(true)
  })

  it("warns about small text, and advises to arrange only who can", async () => {
    await openDialog([ilse, mira])
    expect(byTestId("map-image-small")).toBeNull()
    mounted!.unmount()

    result.scale = 0.4
    await openDialog([ilse, mira])
    expect(text(byTestId("map-image-small"))).toBe(
      "The map is very spread out, so the text on the image is small."
    )
    mounted!.unmount()
    await openDialog([ilse, mira], [], true)
    expect(text(byTestId("map-image-small"))).toContain("Arrange the map")
  })
})
