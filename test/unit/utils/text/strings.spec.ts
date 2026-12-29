import { describe, expect, it } from "vitest"
import { capitalize } from "~/utils/text/strings"

describe("capitalize", () => {
  it("capitalizes the first letter of each word", () => {
    expect(capitalize("fix this string")).toBe("Fix This String")
  })

  it("keeps the other letters as they are by default", () => {
    expect(capitalize("javaSCrIPT")).toBe("JavaSCrIPT")
  })

  it("lowercases the other letters when asked", () => {
    expect(capitalize("javaSCrIPT", true)).toBe("Javascript")
  })

  it("capitalizes after quotes and opening brackets", () => {
    expect(capitalize('the "old" (forgotten) [lands]')).toBe('The "Old" (Forgotten) [Lands]')
  })

  it("handles accented letters", () => {
    expect(capitalize("éclipse de léïm")).toBe("Éclipse De Léïm")
  })

  it("returns an empty string unchanged", () => {
    expect(capitalize("")).toBe("")
  })
})
