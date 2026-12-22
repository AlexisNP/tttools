import { describe, expect, it } from "vitest"
import {
  formProfileIssues,
  isValidFormProfile,
  toFormProfile,
  toProfile
} from "~/utils/profileForm"

describe("the public name in its form", () => {
  it("is an empty field without a name, sent back as none", () => {
    const form = toFormProfile({ name: null, nameRemoved: true, hasPublicWorld: false })
    expect(form).toEqual({ name: "" })
    expect(toProfile(form)).toEqual({ name: null })
    expect(isValidFormProfile(form)).toBe(true)
  })

  it("is sent trimmed", () => {
    expect(toFormProfile({ name: "Tarn", nameRemoved: false, hasPublicWorld: false })).toEqual({
      name: "Tarn"
    })
    expect(toProfile({ name: "  Tarn  Hollow " })).toEqual({ name: "Tarn Hollow" })
  })

  it("is checked once trimmed", () => {
    expect(formProfileIssues({ name: " T " })).toEqual([{ code: "name_length", field: "name" }])
    expect(formProfileIssues({ name: "a@b" })).toEqual([{ code: "name_at", field: "name" }])
    expect(isValidFormProfile({ name: ` ${"a".repeat(40)} ` })).toBe(true)
    expect(isValidFormProfile({ name: "a".repeat(41) })).toBe(false)
  })
})
