import { describe, expect, it } from "vitest"
import { isDigit, isInt, isSignedInt } from "~/utils/Regex"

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
