import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import type { RelationshipTarget } from "@@/models/Relationships"

const event = (name: string): RelationshipTarget => ({
  type: "event",
  id: name.length,
  name,
  isPrivate: false
})

const sent: {
  url: string
  search: string
  page: number
  answer: (names: string[] | Error, hasMore?: boolean) => Promise<void>
}[] = []
const fetchMock = vi.fn(
  (url: string, { query }: { query: { search: string; page: number } }) =>
    new Promise((resolve, reject) => {
      sent.push({
        url,
        ...query,
        answer: async (names, hasMore = false) => {
          if (names instanceof Error) reject(names)
          else resolve({ data: names.map(event), hasMore, hasSeveralCalendars: names.length > 1 })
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
async function mountSearch() {
  let search!: ReturnType<typeof useEventSearch>
  const page = await mountSuspended({
    setup() {
      search = useEventSearch(5)
    },
    render: () => null
  })
  unmount = () => page.unmount()
  const type = async (text: string, wait = 250) => {
    search.query.value = text
    await nextTick()
    await vi.advanceTimersByTimeAsync(wait)
  }
  const names = () => search.events.value?.map(({ name }) => name)
  return { ...search, type, names }
}
const requests = () => sent.map(({ search, page }) => `${search}:${page}`)

describe("useEventSearch", () => {
  beforeEach(() => {
    sent.length = 0
    vi.useFakeTimers()
  })
  afterEach(() => {
    unmount()
    vi.useRealTimers()
  })

  it("loads the first events once", async () => {
    const { load, names, isLoading } = await mountSearch()
    expect(requests()).toEqual([])
    void load()
    void load()
    expect(isLoading.value).toBe(true)
    await sent[0]!.answer(["Siege"])
    await load()
    expect(sent.map(({ url }) => url)).toEqual(["/api/worlds/5/events"])
    expect(names()).toEqual(["Siege"])
    expect(isLoading.value).toBe(false)
  })

  it("searches once, a moment after the last letter", async () => {
    const { type, isLoading } = await mountSearch()
    await type("s", 100)
    await type("si", 249)
    expect(requests()).toEqual([])
    expect(isLoading.value).toBe(true)
    await vi.advanceTimersByTimeAsync(1)
    expect(requests()).toEqual(["si:1"])
  })

  it("keeps the last search when answers come late or in the wrong order", async () => {
    const { type, names, isLoading } = await mountSearch()
    await type("sie")
    await type("feast")
    await sent[1]!.answer(["Feast"])
    await sent[0]!.answer(["Siege"])
    expect(names()).toEqual(["Feast"])

    await type("pact")
    await type("wreck", 0)
    await sent[2]!.answer(["Pact"])
    expect(names()).toEqual(["Feast"])
    expect(isLoading.value).toBe(true)
  })

  it("adds the next events, and starts again with new words", async () => {
    const { type, load, loadMore, names, hasMore } = await mountSearch()
    void load()
    await sent[0]!.answer(["A"], true)
    void loadMore()
    void loadMore()
    await sent[1]!.answer(["BB"], true)
    expect(names()).toEqual(["A", "BB"])

    void loadMore()
    await type("ccc")
    await sent[2]!.answer(["late"], true)
    await loadMore()
    await sent[3]!.answer(["CCC"])
    expect(names()).toEqual(["CCC"])
    expect(hasMore.value).toBe(false)
    await loadMore()
    expect(requests()).toEqual([":1", ":2", ":3", "ccc:1"])
  })

  it("shows nothing when a search for new words fails", async () => {
    const { load, type, names, hasFailed, hasSeveralCalendars } = await mountSearch()
    void load()
    await sent[0]!.answer(["A", "BB"])
    expect(hasSeveralCalendars.value).toBe(true)
    await type("pact")
    await sent[1]!.answer(new Error("down"))
    expect([hasFailed.value, names()]).toEqual([true, undefined])
  })

  it("keeps what is shown when a request fails, and asks for the same again", async () => {
    const { load, loadMore, retry, names, hasFailed, isLoading } = await mountSearch()
    void load()
    await sent[0]!.answer(new Error("down"))
    expect([hasFailed.value, isLoading.value, names()]).toEqual([true, false, undefined])
    void retry()
    expect(hasFailed.value).toBe(false)
    await sent[1]!.answer(["A"], true)
    void loadMore()
    await sent[2]!.answer(new Error("down"))
    expect([hasFailed.value, names()]).toEqual([true, ["A"]])
    void retry()
    await sent[3]!.answer(["BB"])
    expect(names()).toEqual(["A", "BB"])
    expect(requests()).toEqual([":1", ":1", ":2", ":2"])
  })
})
