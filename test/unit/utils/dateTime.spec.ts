import { describe, expect, it } from "vitest"
import { formatDateTime } from "@/utils/dateTime"

describe("formatDateTime", () => {
  // Noon UTC stays on the same day in every time zone the tests may run in
  const noon = "2026-12-01T12:00:00.123456+00:00"

  it("writes the date and time in the locale's medium format", () => {
    expect(formatDateTime(noon, "fr")).toMatch(/^1 déc\. 2026, \d{2}:00$/)
    expect(formatDateTime(noon, "en")).toMatch(/^Dec 1, 2026, \d{1,2}:00 [AP]M$/)
  })

  it("is empty for a missing or unreadable timestamp", () => {
    expect(formatDateTime(undefined, "fr")).toBe("")
    expect(formatDateTime(null, "fr")).toBe("")
    expect(formatDateTime("yesterday", "en")).toBe("")
  })
})
