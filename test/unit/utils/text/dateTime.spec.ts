import { describe, expect, it } from "vitest"
import { formatDateTime, formatFullDay, formatFullDayTime } from "@/utils/text/dateTime"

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

describe("formatFullDay", () => {
  const noon = "2027-01-05T12:00:00.123456+00:00"

  it("writes the day in full, always with its year", () => {
    expect(formatFullDay(noon, "en-GB")).toBe("5 January 2027")
    expect(formatFullDay(noon, "fr")).toBe("5 janvier 2027")
  })

  it("is empty for a missing or unreadable timestamp", () => {
    expect(formatFullDay(undefined, "fr")).toBe("")
    expect(formatFullDay("tomorrow", "fr")).toBe("")
  })
})

describe("formatFullDayTime", () => {
  const noon = "2027-01-05T12:00:00.123456+00:00"

  it("writes the day in full, with the time", () => {
    expect(formatFullDayTime(noon, "en-GB")).toMatch(/^5 January 2027 at \d{2}:00$/)
    expect(formatFullDayTime(noon, "fr")).toMatch(/^5 janvier 2027 à \d{2}:00$/)
  })

  it("is empty for a missing or unreadable timestamp", () => {
    expect(formatFullDayTime(null, "fr")).toBe("")
    expect(formatFullDayTime("tomorrow", "fr")).toBe("")
  })
})
