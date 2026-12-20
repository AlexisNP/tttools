import { describe, expect, it } from "vitest"
import {
  MODERATION_NOTE_HTML_MAX,
  MODERATION_NOTE_MAX,
  REPORT_DETAILS_MAX,
  REPORT_REASONS,
  canModerate,
  moderationIssues,
  moderationSchema,
  reportIssues,
  reportSchema,
  richTextLength
} from "@@/models/Moderation"

describe("reportSchema", () => {
  it("accepts every target and reason, and trims the details", () => {
    for (const target of ["world", "calendar", "event"] as const) {
      expect(reportSchema.parse({ target, targetId: 4, reason: "spam" })).toEqual({
        target,
        targetId: 4,
        reason: "spam"
      })
    }
    for (const reason of REPORT_REASONS) {
      expect(reportSchema.safeParse({ target: "event", targetId: 1, reason }).success).toBe(true)
    }
    expect(
      reportSchema.parse({ target: "event", targetId: 1, reason: "other", details: "  Copié  " })
        .details
    ).toBe("Copié")
  })

  it("refuses unknown targets and reasons, and bad ids", () => {
    const fails = (report: unknown) => !reportSchema.safeParse(report).success

    expect(fails({ target: "character", targetId: 1, reason: "spam" })).toBe(true)
    expect(fails({ target: "event", targetId: 1, reason: "rude" })).toBe(true)
    expect(fails({ target: "event", targetId: 0, reason: "spam" })).toBe(true)
    expect(fails({ target: "event", targetId: 1.5, reason: "spam" })).toBe(true)
    expect(fails({ target: "event", targetId: "1", reason: "spam" })).toBe(true)
    expect(fails({ target: "event", reason: "spam" })).toBe(true)
  })
})

describe("reportIssues", () => {
  it("finds nothing in a report with a reason", () => {
    expect(reportIssues({ reason: "spam" })).toEqual([])
    expect(reportIssues({ reason: "copyright", details: "From a published module" })).toEqual([])
    expect(reportIssues({ reason: "other", details: "Something odd" })).toEqual([])
  })

  it("asks for details with “other”", () => {
    const issue = [{ code: "details_required", field: "details" }]

    expect(reportIssues({ reason: "other" })).toEqual(issue)
    expect(reportIssues({ reason: "other", details: "   " })).toEqual(issue)
  })

  it("refuses details over the limit, trimmed", () => {
    expect(reportIssues({ reason: "spam", details: "a".repeat(REPORT_DETAILS_MAX) })).toEqual([])
    expect(
      reportIssues({ reason: "spam", details: ` ${"a".repeat(REPORT_DETAILS_MAX)} ` })
    ).toEqual([])
    expect(reportIssues({ reason: "spam", details: "a".repeat(REPORT_DETAILS_MAX + 1) })).toEqual([
      { code: "too_long", field: "details" }
    ])
  })
})

describe("richTextLength", () => {
  it("counts the text without its tags", () => {
    expect(richTextLength("<p>Remove the <strong>link</strong>.</p>")).toBe(16)
    expect(richTextLength("<ul><li><p>One</p></li><li><p>Two</p></li></ul>")).toBe(6)
  })

  it("counts an empty editor as empty", () => {
    expect(richTextLength(undefined)).toBe(0)
    expect(richTextLength(null)).toBe(0)
    expect(richTextLength("")).toBe(0)
    expect(richTextLength("<p></p>")).toBe(0)
    expect(richTextLength("<p> </p><p><br></p>")).toBe(0)
    expect(richTextLength("<p>&nbsp;</p>")).toBe(0)
  })

  it("counts an entity as one character", () => {
    expect(richTextLength("<p>Tom &amp; Jerry</p>")).toBe(11)
    expect(richTextLength("<p>&lt;b&gt; &#233;t&#xE9;</p>")).toBe(7)
  })

  it("leaves unknown entities as they are", () => {
    expect(richTextLength("<p>&unknown;</p>")).toBe(9)
    expect(richTextLength("<p>&#99999999;</p>")).toBe(11)
  })
})

describe("moderationSchema", () => {
  it("accepts each action, with or without a note", () => {
    expect(moderationSchema.parse({ target: "calendar", targetId: 2, action: "approve" })).toEqual({
      target: "calendar",
      targetId: 2,
      action: "approve"
    })
    expect(
      moderationSchema.parse({ target: "event", targetId: 3, action: "hide", note: "<p>Spam</p>" })
        .note
    ).toBe("<p>Spam</p>")
  })

  it("refuses unknown actions and targets", () => {
    const fails = (request: unknown) => !moderationSchema.safeParse(request).success

    expect(fails({ target: "event", targetId: 1, action: "delete" })).toBe(true)
    expect(fails({ target: "user", targetId: 1, action: "hide" })).toBe(true)
    expect(fails({ target: "event", targetId: -1, action: "hide" })).toBe(true)
  })
})

describe("moderationIssues", () => {
  it("finds nothing in a valid request", () => {
    expect(moderationIssues({ target: "calendar", action: "approve" })).toEqual([])
    expect(
      moderationIssues({ target: "calendar", action: "reject", note: "<p>Empty</p>" })
    ).toEqual([])
    expect(moderationIssues({ target: "world", action: "hide", note: "<p>Address</p>" })).toEqual(
      []
    )
    expect(moderationIssues({ target: "event", action: "restore" })).toEqual([])
    expect(moderationIssues({ target: "event", action: "dismiss" })).toEqual([])
  })

  it("asks for a note to hide or reject", () => {
    const issue = [{ code: "note_required", field: "note" }]

    expect(moderationIssues({ target: "event", action: "hide" })).toEqual(issue)
    expect(moderationIssues({ target: "event", action: "hide", note: "<p></p>" })).toEqual(issue)
    expect(moderationIssues({ target: "calendar", action: "reject", note: "  " })).toEqual(issue)
  })

  it("approves and rejects calendars only", () => {
    expect(moderationIssues({ target: "world", action: "approve" })).toEqual([
      { code: "action_not_allowed", field: "action" }
    ])
    expect(moderationIssues({ target: "event", action: "reject", note: "<p>No</p>" })).toEqual([
      { code: "action_not_allowed", field: "action" }
    ])
  })

  it("refuses a note over the text or the HTML limit", () => {
    const text = (length: number) => `<p>${"a".repeat(length)}</p>`

    expect(
      moderationIssues({ target: "event", action: "hide", note: text(MODERATION_NOTE_MAX) })
    ).toEqual([])
    expect(
      moderationIssues({ target: "event", action: "hide", note: text(MODERATION_NOTE_MAX + 1) })
    ).toEqual([{ code: "too_long", field: "note" }])

    const heavy = `<p>${"<strong>a</strong>".repeat(Math.ceil(MODERATION_NOTE_HTML_MAX / 18))}</p>`
    expect(richTextLength(heavy)).toBeLessThanOrEqual(MODERATION_NOTE_MAX)
    expect(moderationIssues({ target: "event", action: "hide", note: heavy })).toEqual([
      { code: "too_long", field: "note" }
    ])
  })

  it("checks the length of an optional note too", () => {
    expect(
      moderationIssues({
        target: "event",
        action: "restore",
        note: "a".repeat(MODERATION_NOTE_MAX + 1)
      })
    ).toEqual([{ code: "too_long", field: "note" }])
  })
})

describe("canModerate", () => {
  it("lets moderators, admins and super admins moderate", () => {
    expect(canModerate("moderator")).toBe(true)
    expect(canModerate("admin")).toBe(true)
    expect(canModerate("sa")).toBe(true)
  })

  it("refuses users and the signed out", () => {
    expect(canModerate("user")).toBe(false)
    expect(canModerate("")).toBe(false)
    expect(canModerate(null)).toBe(false)
    expect(canModerate(undefined)).toBe(false)
    expect(canModerate("Moderator")).toBe(false)
  })
})
