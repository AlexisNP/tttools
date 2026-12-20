import { describe, expect, it } from "vitest"
import { dayOffset, relativeTime } from "#layers/moderation/app/utils/moderationTime"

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
