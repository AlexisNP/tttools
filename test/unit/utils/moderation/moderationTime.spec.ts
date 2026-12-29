import { describe, expect, it } from "vitest"
import { dayOffset, formatBanEnd, relativeTime } from "#layers/moderation/app/utils/moderationTime"

const NOW = new Date("2026-12-20T15:00:00")

describe("relativeTime", () => {
  it.each([
    ["2026-12-20T14:40:00", "20 minutes ago"],
    ["2026-12-20T13:00:00", "2 hours ago"],
    ["2026-12-19T15:00:00", "yesterday"],
    ["2026-12-17T15:00:00", "3 days ago"],
    ["2026-10-20T15:00:00", "2 months ago"],
    ["2024-12-20T15:00:00", "2 years ago"]
  ])("writes %s from now", (iso, expected) => {
    expect(relativeTime(new Date(iso).toISOString(), "en", NOW.getTime())).toBe(expected)
  })

  it("is in the given language", () => {
    expect(relativeTime(new Date("2026-12-17T15:00:00").toISOString(), "fr", NOW.getTime())).toBe(
      "il y a 3 jours"
    )
  })

  it("is empty for a date it cannot read", () => {
    expect(relativeTime("not a date", "en", NOW.getTime())).toBe("")
  })
})

describe("dayOffset", () => {
  it("tells today and yesterday apart from older days, at local midnight", () => {
    expect(dayOffset(new Date("2026-12-20T00:00:00").toISOString(), NOW)).toBe("today")
    expect(dayOffset(new Date("2026-12-19T23:59:00").toISOString(), NOW)).toBe("yesterday")
    expect(dayOffset(new Date("2026-12-19T00:00:00").toISOString(), NOW)).toBe("yesterday")
    expect(dayOffset(new Date("2026-12-18T23:59:00").toISOString(), NOW)).toBeNull()
    expect(dayOffset("not a date", NOW)).toBeNull()
  })
})

describe("formatBanEnd", () => {
  const createdAt = "2026-12-22T12:00:00Z"

  it("gives the day, with the time for a one-day ban", () => {
    expect(formatBanEnd({ createdAt, expiresAt: "2027-01-21T12:00:00Z" }, "en-GB")).toBe(
      "21 January 2027"
    )
    expect(formatBanEnd({ createdAt, expiresAt: "2026-12-23T12:00:00Z" }, "en-GB")).toMatch(
      /^23 December 2026 at \d{2}:00$/
    )
  })

  it("is empty for a definitive ban", () => {
    expect(formatBanEnd({ createdAt, expiresAt: null }, "en-GB")).toBe("")
  })
})
