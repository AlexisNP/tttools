import { describe, expect, it } from "vitest"
import {
  moderationSection,
  moderationSectionCount,
  visibleModerationSections
} from "#layers/moderation/app/utils/moderationSections"

const summary = {
  openReports: 7,
  openReportItems: 4,
  waitingForReview: 3,
  reviewRequests: 2,
  hidden: 2
}

describe("moderationSection", () => {
  it("names the section of each dashboard page", () => {
    expect(moderationSection("/admin")).toBe("overview")
    expect(moderationSection("/admin/")).toBe("overview")
    expect(moderationSection("/admin/reports")).toBe("reports")
    expect(moderationSection("/admin/validation")).toBe("validation")
    expect(moderationSection("/admin/hidden")).toBe("hidden")
    expect(moderationSection("/admin/accounts")).toBe("accounts")
    expect(moderationSection("/admin/history")).toBe("history")
    expect(moderationSection("/admin/announcement")).toBe("announcement")
  })

  it("lights the parent of a detail page", () => {
    expect(moderationSection("/admin/reports/event/12")).toBe("reports")
    expect(moderationSection("/admin/calendars/4")).toBe("validation")
    expect(moderationSection("/admin/accounts/a1")).toBe("accounts")
  })

  it("is none outside the dashboard", () => {
    expect(moderationSection("/my")).toBeNull()
    expect(moderationSection("/administration")).toBeNull()
    expect(moderationSection("/admin/reportsX")).toBeNull()
  })
})

describe("visibleModerationSections", () => {
  const common = ["overview", "reports", "validation", "hidden", "accounts", "history"]

  it("ends with the announcement for admins and super admins", () => {
    for (const role of ["admin", "sa"]) {
      expect(visibleModerationSections(role)).toEqual([...common, "announcement"])
    }
  })

  it("leaves the announcement out for everyone else", () => {
    for (const role of ["moderator", undefined, null]) {
      expect(visibleModerationSections(role)).toEqual(common)
    }
  })
})

describe("moderationSectionCount", () => {
  it("counts open reports, calendars to review and requests, and hidden content", () => {
    expect(moderationSectionCount("reports", summary)).toBe(7)
    expect(moderationSectionCount("validation", summary)).toBe(5)
    expect(moderationSectionCount("hidden", summary)).toBe(2)
  })

  it("has no count for the overview, the accounts and the history, nor before the summary loads", () => {
    expect(moderationSectionCount("overview", summary)).toBeUndefined()
    expect(moderationSectionCount("accounts", summary)).toBeUndefined()
    expect(moderationSectionCount("history", summary)).toBeUndefined()
    expect(moderationSectionCount("reports", undefined)).toBeUndefined()
  })
})
