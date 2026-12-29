import { afterEach, describe, expect, it, vi } from "vitest"
import { allRows } from "@@/server/utils/storage/allRows"

describe("allRows", () => {
  afterEach(() => vi.unstubAllGlobals())

  const pages = (stored: number[], most = Infinity) =>
    vi.fn(async (from: number, to: number) => ({
      data: stored.slice(from, Math.min(to + 1, from + most)),
      error: null,
      count: stored.length
    }))
  const numbers = (length: number) => Array.from({ length }, (_, index) => index)

  it.each([
    [0, 1],
    [3, 1],
    [4, 1],
    [5, 2],
    [9, 3]
  ])("reads %i rows in %i requests of 4", async (length, requests) => {
    const readPage = pages(numbers(length))
    expect(await allRows(readPage, 4)).toEqual(numbers(length))
    expect(readPage).toHaveBeenCalledTimes(requests)
  })

  it("reads on when the server gives fewer rows than asked for", async () => {
    expect(await allRows(pages(numbers(9), 2), 4)).toEqual(numbers(9))
  })

  it("stops when rows are deleted meanwhile", async () => {
    const readPage = async (from: number) => ({ data: from ? [] : [1, 2], error: null, count: 5 })
    expect(await allRows(readPage, 2)).toEqual([1, 2])
  })

  it("fails when a page cannot be read", async () => {
    vi.stubGlobal("unknownError", () => new Error("unknown"))
    const readPage = async () => ({ data: null, error: {}, count: null })
    await expect(allRows(readPage)).rejects.toThrow("unknown")
  })
})
