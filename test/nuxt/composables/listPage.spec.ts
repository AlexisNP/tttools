import { afterEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"

let mounted: { unmount: () => void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

describe("useListPage", () => {
  async function mountPage(count: number, query: string) {
    const total = ref(count)
    let page!: Ref<number>
    mounted = await mountSuspended(
      defineComponent({
        setup() {
          page = useListPage(() => total.value, 10)
          return () => page.value
        }
      }),
      { route: `/about${query}` }
    )
    return { total, page }
  }
  const inAddress = (page: string | undefined) =>
    vi.waitFor(() => expect(useRoute().query.page).toBe(page))

  it.each([
    ["", 1, undefined],
    ["?page=2", 2, "2"],
    ["?page=9", 3, "3"],
    ["?page=no", 1, undefined],
    ["?page=0", 1, undefined]
  ])("opens %s on page %i, and corrects the address", async (query, expected, shown) => {
    const { page } = await mountPage(25, query)
    expect(page.value).toBe(expected)
    await inAddress(shown)
  })

  it("keeps the rest of the address, and comes back in range when the list shrinks", async () => {
    const { page, total } = await mountPage(25, "?tab=all")
    page.value = 3
    await inAddress("3")
    expect(useRoute().query.tab).toBe("all")

    total.value = 12
    await nextTick()
    expect(page.value).toBe(2)
    await inAddress("2")
    total.value = 0
    await nextTick()
    expect(page.value).toBe(1)
    await inAddress(undefined)
  })
})
