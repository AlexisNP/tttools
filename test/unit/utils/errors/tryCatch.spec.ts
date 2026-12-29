import { describe, expect, it } from "vitest"
import { tryCatch } from "~/utils/errors/tryCatch"

describe("tryCatch", () => {
  it("returns the data of a resolved promise", async () => {
    expect(await tryCatch(Promise.resolve(42))).toEqual({ data: 42, error: null })
  })

  it("returns the error of a rejected promise instead of throwing", async () => {
    const error = new Error("Network down")

    expect(await tryCatch(Promise.reject(error))).toEqual({ data: null, error })
  })

  it("keeps non-Error rejection values", async () => {
    expect(await tryCatch(Promise.reject("aborted"))).toEqual({ data: null, error: "aborted" })
  })
})
