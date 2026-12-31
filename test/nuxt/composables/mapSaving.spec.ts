import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import type { MapItem } from "@@/models/RelationshipMaps"
import { useToast } from "~/components/ui/toast"

const item = (x: number): MapItem => ({
  target: { type: "character", id: 1, name: "Ilse", isPrivate: false },
  x,
  y: 0
})

const sent: { x: number; answer: (error?: unknown) => Promise<void> }[] = []
const fetchMock = vi.fn(
  (_url: string, { body }: { body: { items: MapItem[] } }) =>
    new Promise((resolve, reject) => {
      sent.push({
        x: body.items[0]!.x,
        answer: async (error) => {
          if (error) reject(error as Error)
          else resolve(null)
          await flushPromises()
        }
      })
    })
)

mockNuxtImport<typeof $fetch>(
  "$fetch" as never,
  () => ((...args: Parameters<typeof fetchMock>) => fetchMock(...args)) as never
)

let unmount: () => void
async function mountSaving() {
  const items = shallowRef([item(0)])
  let saving!: ReturnType<typeof useMapSaving>
  const page = await mountSuspended({
    setup() {
      saving = useMapSaving(5, items)
    },
    render: () => null
  })
  unmount = () => page.unmount()
  const move = async (x: number) => {
    items.value = [item(x)]
    await nextTick()
  }
  return { ...saving, move }
}
const xs = () => sent.map(({ x }) => x)
const wait = (ms = 800) => vi.advanceTimersByTimeAsync(ms)
const isLeavingStopped = () => {
  const event = new Event("beforeunload", { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

describe("useMapSaving", () => {
  beforeEach(() => {
    sent.length = 0
    fetchMock.mockClear()
    vi.useFakeTimers()
  })
  afterEach(() => {
    unmount()
    vi.useRealTimers()
    useToast().dismiss()
  })

  it("saves ten moves once, a moment after the last", async () => {
    const { move, state } = await mountSaving()
    await wait()
    expect([xs(), state.value]).toEqual([[], "idle"])

    for (let x = 1; x <= 10; x++) {
      await move(x)
      await wait(100)
    }
    expect([xs(), state.value]).toEqual([[], "saving"])
    await wait()
    expect(xs()).toEqual([10])
    expect(fetchMock).toHaveBeenCalledWith("/api/maps/5/items", {
      method: "PUT",
      keepalive: true,
      body: { items: [{ target: { type: "character", id: 1 }, x: 10, y: 0 }] }
    })
    expect(state.value).toBe("saving")
    await sent[0]!.answer()
    expect(state.value).toBe("saved")
  })

  it("never sends two saves at once, and sends what changed meanwhile", async () => {
    const { move, state } = await mountSaving()
    await move(1)
    await wait()
    await move(2)
    await wait(2000)
    expect(xs()).toEqual([1])
    await sent[0]!.answer()
    expect([xs(), state.value]).toEqual([[1, 2], "saving"])
    await sent[1]!.answer()
    expect(state.value).toBe("saved")

    await move(3)
    await wait()
    await move(4)
    await sent[2]!.answer()
    expect(xs()).toEqual([1, 2, 3])
    await wait()
    expect(xs()).toEqual([1, 2, 3, 4])
  })

  it("says when a save fails, tries again, and holds the tab only then", async () => {
    const { move, state, retry } = await mountSaving()
    await move(1)
    expect(isLeavingStopped()).toBe(false)
    await wait()
    await sent[0]!.answer(new Error("offline"))
    expect(state.value).toBe("failed")
    expect(isLeavingStopped()).toBe(true)
    await wait(5000)
    expect(xs()).toEqual([1])

    void retry()
    expect(xs()).toEqual([1, 1])
    await sent[1]!.answer()
    expect(state.value).toBe("saved")
    expect(isLeavingStopped()).toBe(false)
  })

  it("tries again by itself at the next move", async () => {
    const { move, state } = await mountSaving()
    await move(1)
    await wait()
    await sent[0]!.answer(new Error("offline"))
    await move(2)
    await wait()
    await sent[1]!.answer()
    expect([xs(), state.value]).toEqual([[1, 2], "saved"])
  })

  it("saves at once what is left when the page is left, and says if that fails", async () => {
    const { move } = await mountSaving()
    await move(1)
    unmount()
    expect(xs()).toEqual([1])
    await sent[0]!.answer(new Error("offline"))
    expect(useToast().toasts.value.map(({ title }) => title)).toEqual([
      "The places could not be saved."
    ])
    await wait(5000)
    expect(xs()).toEqual([1])
  })

  it("finishes the save under way before the last one", async () => {
    const { move } = await mountSaving()
    await move(1)
    await wait()
    await move(2)
    unmount()
    expect(xs()).toEqual([1])
    await sent[0]!.answer()
    expect(xs()).toEqual([1, 2])
  })

  it("saves when the tab closes, and nothing when all is saved", async () => {
    const { move } = await mountSaving()
    window.dispatchEvent(new Event("pagehide"))
    expect(xs()).toEqual([])
    await move(1)
    window.dispatchEvent(new Event("pagehide"))
    expect(xs()).toEqual([1])
  })

  it("forgets what is left once the map is deleted", async () => {
    const { move, discard } = await mountSaving()
    await move(1)
    discard()
    unmount()
    await wait()
    expect(xs()).toEqual([])
  })
})
