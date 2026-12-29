import { describe, expect, it } from "vitest"
import { isDigit, isInt, isSignedInt, isUuid } from "~/utils/text/regex"

describe("isDigit", () => {
  it("accepts a single digit only", () => {
    expect(isDigit("7")).toBe(true)
    expect(isDigit("12")).toBe(false)
    expect(isDigit("a")).toBe(false)
    expect(isDigit("")).toBe(false)
  })

  it("gives the same answer on repeated calls", () => {
    expect([isDigit("3"), isDigit("3"), isDigit("3")]).toEqual([true, true, true])
  })
})

describe("isInt", () => {
  it("accepts unsigned integers", () => {
    expect(isInt("0")).toBe(true)
    expect(isInt("3209")).toBe(true)
  })

  it("rejects signs, decimals and letters", () => {
    expect(isInt("-3")).toBe(false)
    expect(isInt("3.5")).toBe(false)
    expect(isInt("3a")).toBe(false)
  })

  it("accepts the empty string", () => {
    expect(isInt("")).toBe(true)
  })
})

describe("isSignedInt", () => {
  it("accepts integers with an optional sign", () => {
    expect(isSignedInt("-756")).toBe(true)
    expect(isSignedInt("+3")).toBe(true)
    expect(isSignedInt("42")).toBe(true)
  })

  it("rejects a lone sign, decimals and the empty string", () => {
    expect(isSignedInt("-")).toBe(false)
    expect(isSignedInt("1.5")).toBe(false)
    expect(isSignedInt("")).toBe(false)
  })
})

describe("isUuid", () => {
  it("accepts an account id only", () => {
    expect(isUuid("3f2504e0-4f89-41d3-9a0c-0305e82c3301")).toBe(true)
    expect(isUuid("3F2504E0-4F89-41D3-9A0C-0305E82C3301")).toBe(true)
    for (const id of ["", "12", "3f2504e0-4f89-41d3-9a0c-0305e82c330", "../3f2504e0"]) {
      expect(isUuid(id)).toBe(false)
    }
  })
})
