import { describe, expect, it } from "vitest"
import {
  ANNOUNCEMENT_HOURS,
  ANNOUNCEMENT_HOURS_MAX,
  ANNOUNCEMENT_HTML_MAX,
  ANNOUNCEMENT_TEXT_MAX,
  announcementIssues,
  announcementSchema,
  canAnnounce
} from "@@/models/Announcement"

const text = "<p>New version <strong>tonight</strong></p>"
const long = (length: number) => `<p><em>${"a".repeat(length)}</em></p>`

describe("announcementIssues", () => {
  it("accepts two texts within the limit, not counting their tags", () => {
    expect(announcementIssues({ textFr: text, textEn: text })).toEqual([])
    const longest = long(ANNOUNCEMENT_TEXT_MAX)
    expect(announcementIssues({ textFr: longest, textEn: longest })).toEqual([])
  })

  it("asks for both languages, French first", () => {
    expect(announcementIssues({ textFr: "", textEn: "<p>&nbsp; </p>" })).toEqual([
      { code: "text_required", field: "textFr" },
      { code: "text_required", field: "textEn" }
    ])
  })

  it("refuses a text that is too long to read", () => {
    expect(announcementIssues({ textFr: text, textEn: long(ANNOUNCEMENT_TEXT_MAX + 1) })).toEqual([
      { code: "too_long", field: "textEn" }
    ])
  })

  it("refuses a short text with too much markup to store", () => {
    const link = `<p><a href="https://example.com/${"a".repeat(ANNOUNCEMENT_HTML_MAX)}">here</a></p>`
    expect(announcementIssues({ textFr: link, textEn: text })).toEqual([
      { code: "too_long", field: "textFr" }
    ])
  })
})

describe("announcementSchema", () => {
  const parse = (hours: unknown) =>
    announcementSchema.safeParse({ textFr: text, textEn: text, hours }).success

  it("takes each proposed duration, or none", () => {
    for (const hours of [...ANNOUNCEMENT_HOURS, null]) expect(parse(hours)).toBe(true)
  })

  it("refuses other durations", () => {
    for (const hours of [0, -1, 1.5, ANNOUNCEMENT_HOURS_MAX + 1, "3", undefined])
      expect(parse(hours)).toBe(false)
  })
})

describe("canAnnounce", () => {
  it("is for admins, not for moderators", () => {
    expect(["sa", "admin", "moderator", "user", undefined, null].map(canAnnounce)).toEqual([
      true,
      true,
      false,
      false,
      false,
      false
    ])
  })
})
