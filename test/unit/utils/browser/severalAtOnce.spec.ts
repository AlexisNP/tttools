import { describe, expect, it } from "vitest"
import { severalAtOnce } from "~/utils/browser/severalAtOnce"

describe("severalAtOnce", () => {
  it("runs each item once, never more than the limit together", async () => {
    const done: number[] = []
    let running = 0
    let most = 0
    await severalAtOnce([1, 2, 3, 4, 5, 6, 7], 3, async (item) => {
      most = Math.max(most, ++running)
      await new Promise((resolve) => setTimeout(resolve, 8 - item))
      running--
      done.push(item)
    })
    expect(done.toSorted()).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(most).toBe(3)
  })

  it("does nothing with an empty list, and rejects when an item does", async () => {
    await severalAtOnce([], 3, () => Promise.reject(new Error("never")))
    await expect(severalAtOnce([1], 3, () => Promise.reject(new Error("no")))).rejects.toThrow("no")
  })
})
