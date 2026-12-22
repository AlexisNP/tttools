import { describe, expect, it } from "vitest"
import {
  PROFILE_NAME_MAX,
  PROFILE_NAME_MIN,
  profileIssues,
  profileSchema,
  toProfileName
} from "@@/models/Profile"

describe("toProfileName", () => {
  it("trims the name and keeps single spaces", () => {
    expect(toProfileName("  Tarn \n  Hollow ")).toBe("Tarn Hollow")
  })

  it("reads an empty or blank name as none", () => {
    for (const value of ["", "   ", "\u200b\u200b", " \u200b ", null, undefined]) {
      expect(toProfileName(value)).toBeNull()
    }
  })

  it("removes invisible characters, those that turn the text around included", () => {
    expect(toProfileName("Ta\u200brn\u202e")).toBe("Tarn")
    expect(toProfileName("Tarn \u200b Hollow")).toBe("Tarn Hollow")
  })

  it("writes an accent the same way however it was typed", () => {
    expect(toProfileName("Ase\u0301nys")).toBe("As\u00e9nys")
  })
})

describe("profileIssues", () => {
  it("accepts no name, and names within the limits", () => {
    expect(profileIssues(null)).toEqual([])
    expect(profileIssues("a".repeat(PROFILE_NAME_MIN))).toEqual([])
    expect(profileIssues("a".repeat(PROFILE_NAME_MAX))).toEqual([])
  })

  it("refuses names outside the limits", () => {
    const issue = [{ code: "name_length", field: "name" }]

    expect(profileIssues("a".repeat(PROFILE_NAME_MIN - 1))).toEqual(issue)
    expect(profileIssues("a".repeat(PROFILE_NAME_MAX + 1))).toEqual(issue)
  })

  it("counts an emoji as one character, as the database does", () => {
    expect(profileIssues("🐉")).toEqual([{ code: "name_length", field: "name" }])
    expect(profileIssues("🐉".repeat(PROFILE_NAME_MAX))).toEqual([])
  })

  it("refuses an e-mail address", () => {
    expect(profileIssues("tarn@example.org")).toEqual([{ code: "name_at", field: "name" }])
  })
})

describe("profileSchema", () => {
  it("needs the name, even to clear it", () => {
    expect(profileSchema.safeParse({ name: null }).success).toBe(true)
    expect(profileSchema.safeParse({ name: "Tarn" }).success).toBe(true)
    expect(profileSchema.safeParse({}).success).toBe(false)
    expect(profileSchema.safeParse({ name: 4 }).success).toBe(false)
  })
})
