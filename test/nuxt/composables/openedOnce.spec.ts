import { describe, expect, it } from "vitest"
import { nextTick, ref } from "vue"

describe("useOpenedOnce", () => {
  it("turns true on the first opening, and stays so once closed", async () => {
    const isOpen = ref(false)
    const hasOpened = useOpenedOnce(isOpen)
    expect(hasOpened.value).toBe(false)

    isOpen.value = true
    await nextTick()
    expect(hasOpened.value).toBe(true)

    isOpen.value = false
    await nextTick()
    expect(hasOpened.value).toBe(true)
  })

  it("starts true for what is already open", () => {
    expect(useOpenedOnce(ref(true)).value).toBe(true)
  })
})
