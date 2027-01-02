import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import type { MapItem } from "@@/models/RelationshipMaps"
import MapCanvas from "~/components/map/Canvas.client.vue"
import { byTestId } from "../../helpers"

const people = (count: number): MapItem[] =>
  Array.from({ length: count }, (_, index) => ({
    target: {
      type: "character",
      id: index + 1,
      shortId: `c${index}`,
      name: `P${index}`,
      isPrivate: false
    },
    x: index * 200,
    y: 0
  }))

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined
async function mountCanvas(count: number, readOnly = false) {
  mounted?.unmount()
  mounted = await mountSuspended(MapCanvas, {
    props: { items: people(count), relationships: [], readOnly },
    attachTo: document.body
  })
  await flushPromises()
}

function setWidth(width: number) {
  ;(
    window as unknown as { happyDOM: { setViewport: (size: object) => void } }
  ).happyDOM.setViewport({ width, height: 900 })
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
  setWidth(1024)
})

describe("the overview of a relationship map", () => {
  it.each([false, true])(
    "shows from 13 items, for visitors too (read only: %s)",
    async (isPublic) => {
      await mountCanvas(12, isPublic)
      expect(byTestId("map-zoomIn")).not.toBeNull()
      expect([byTestId("map-overview"), byTestId("map-overview-toggle")]).toEqual([null, null])

      await mounted!.setProps({ items: people(13) })
      expect(byTestId("map-overview")).not.toBeNull()
      expect(byTestId("map-overview-toggle")!.getAttribute("aria-pressed")).toBe("true")
    }
  )

  it("stays closed on every map once closed", async () => {
    await mountCanvas(13)
    byTestId("map-overview-toggle")!.click()
    await flushPromises()
    expect(byTestId("map-overview")).toBeNull()

    await mountCanvas(20, true)
    expect(byTestId("map-overview")).toBeNull()
    expect(byTestId("map-overview-toggle")!.getAttribute("aria-pressed")).toBe("false")
    byTestId("map-overview-toggle")!.click()
    await flushPromises()
    expect(byTestId("map-overview")).not.toBeNull()
  })

  it("is not there on a phone", async () => {
    setWidth(375)
    await mountCanvas(20)
    expect([byTestId("map-overview"), byTestId("map-overview-toggle")]).toEqual([null, null])
  })
})
