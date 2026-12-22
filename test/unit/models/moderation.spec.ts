import { beforeAll, describe, expect, it, vi } from "vitest"
import {
  ACCOUNT_DECISIONS,
  BAN_DAYS,
  BAN_DAYS_MAX,
  BAN_REASONS,
  MODERATION_NOTE_HTML_MAX,
  MODERATION_NOTE_MAX,
  REASON_GROUPS,
  REPORT_DETAILS_MAX,
  REPORT_REASONS,
  accountDecisionSchema,
  banIssues,
  banSchema,
  canBanForGood,
  canModerate,
  moderationIssues,
  moderationSchema,
  personName,
  reportIssues,
  reportSchema,
  richTextLength,
  unbanIssues,
  unbanSchema
} from "@@/models/Moderation"

const ACCOUNT_ID = "3f0c2a4e-8a51-4c0e-9a5d-0d9a7c1b2e3f"

describe("report reasons", () => {
  type Words = Record<string, string>
  type Messages = Record<
    "en" | "fr",
    { report: { groups: Words; reasons: Words; reasonsInline: Words } }
  >
  let messages: Messages

  beforeAll(async () => {
    vi.stubGlobal("defineI18nConfig", (config: () => unknown) => config())
    const config = await import("@@/i18n/i18n.config")
    messages = (config.default as unknown as { messages: Messages }).messages
    vi.unstubAllGlobals()
  })

  it("puts each reason in exactly one group", () => {
    const grouped = Object.values(REASON_GROUPS).flat()

    expect(new Set(grouped).size).toBe(grouped.length)
    expect([...grouped].sort()).toEqual([...REPORT_REASONS].sort())
  })

  it("keeps the reasons of reports already sent", () => {
    expect(REPORT_REASONS).toEqual(
      expect.arrayContaining([
        "spam",
        "hateful",
        "sexual",
        "violent",
        "illegal",
        "copyright",
        "personal_data",
        "other"
      ])
    )
  })

  it.each(["en", "fr"] as const)("has a label for each reason and group in %s", (locale) => {
    const { groups, reasons, reasonsInline } = messages[locale].report

    expect(Object.keys(groups)).toEqual(Object.keys(REASON_GROUPS))
    expect(Object.keys(reasons)).toEqual([...REPORT_REASONS])
    expect(Object.keys(reasonsInline)).toEqual([...REPORT_REASONS])
  })
})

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

  it("names an account by its uuid, never by a number", () => {
    const report = { target: "account", accountId: ACCOUNT_ID, reason: "transphobia" }
    const fails = (report: unknown) => !reportSchema.safeParse(report).success

    expect(reportSchema.parse(report)).toEqual(report)
    expect(fails({ target: "account", targetId: 1, reason: "spam" })).toBe(true)
    expect(fails({ target: "account", accountId: "1", reason: "spam" })).toBe(true)
    expect(fails({ target: "event", accountId: ACCOUNT_ID, reason: "spam" })).toBe(true)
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
    expect(fails({ target: "account", targetId: 1, action: "dismiss" })).toBe(true)
  })
})

describe("accountDecisionSchema", () => {
  it("accepts the decisions about an account only", () => {
    for (const action of ACCOUNT_DECISIONS) {
      expect(accountDecisionSchema.safeParse({ accountId: ACCOUNT_ID, action }).success).toBe(true)
    }
    expect(accountDecisionSchema.safeParse({ accountId: ACCOUNT_ID, action: "hide" }).success).toBe(
      false
    )
    expect(accountDecisionSchema.safeParse({ accountId: 4, action: "dismiss" }).success).toBe(false)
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

describe("banSchema", () => {
  const ban = { accountId: ACCOUNT_ID, reasons: ["insults", "transphobia"], days: 7 }
  const accepts = (overrides: object) => banSchema.safeParse({ ...ban, ...overrides }).success

  it("accepts every reason of a report but “other”", () => {
    expect([...BAN_REASONS, "other"].sort()).toEqual([...REPORT_REASONS].sort())
    expect(accepts({ reasons: [...BAN_REASONS] })).toBe(true)
    expect(accepts({ reasons: ["other"] })).toBe(false)
    expect(accepts({ reasons: ["rude"] })).toBe(false)
  })

  it("accepts the durations offered, up to the limit", () => {
    for (const days of BAN_DAYS) expect(accepts({ days })).toBe(true)
    expect(accepts({ days: BAN_DAYS_MAX })).toBe(true)
    for (const days of [0, -1, 1.5, BAN_DAYS_MAX + 1, "7"]) expect(accepts({ days })).toBe(false)
  })

  it("never takes a missing duration for a definitive ban", () => {
    expect(accepts({ days: null })).toBe(true)
    expect(accepts({ days: undefined })).toBe(false)
  })

  it("names the account by its uuid", () => {
    expect(accepts({ accountId: 4 })).toBe(false)
    expect(unbanSchema.safeParse({ accountId: ACCOUNT_ID }).success).toBe(true)
    expect(unbanSchema.safeParse({ accountId: 4 }).success).toBe(false)
  })
})

describe("banIssues", () => {
  const note = "<p>Three events insult a player.</p>"
  const noteRequired = { code: "note_required", field: "note" }
  const tooLong = { code: "too_long", field: "note" }

  it("asks for a reason", () => {
    const reasonRequired = { code: "reason_required", field: "reasons" }

    expect(banIssues({ reasons: [], note })).toEqual([reasonRequired])
    expect(banIssues({ reasons: [] })).toEqual([reasonRequired, noteRequired])
  })

  it("asks for a note, except for spam alone", () => {
    expect(banIssues({ reasons: ["insults"], note })).toEqual([])
    expect(banIssues({ reasons: ["insults"] })).toEqual([noteRequired])
    expect(banIssues({ reasons: ["insults"], note: "<p></p>" })).toEqual([noteRequired])
    expect(banIssues({ reasons: ["spam", "insults"] })).toEqual([noteRequired])
    expect(banIssues({ reasons: ["spam"] })).toEqual([])
  })

  it("refuses a note over the text or the HTML limit, to lift a ban too", () => {
    const long = "a".repeat(MODERATION_NOTE_MAX + 1)
    const heavy = `<p>${"<b></b>".repeat(MODERATION_NOTE_HTML_MAX / 7)}a</p>`

    expect(banIssues({ reasons: ["spam"], note: long })).toEqual([tooLong])
    expect(banIssues({ reasons: ["insults"], note: heavy })).toEqual([tooLong])
    expect(unbanIssues({ note: long })).toEqual([tooLong])
    expect(unbanIssues({ note })).toEqual([])
    expect(unbanIssues({})).toEqual([])
  })
})

describe("canBanForGood", () => {
  it("is for admins and super admins", () => {
    expect(canBanForGood("sa")).toBe(true)
    expect(canBanForGood("admin")).toBe(true)
    expect(canBanForGood("moderator")).toBe(false)
    expect(canBanForGood("user")).toBe(false)
    expect(canBanForGood(null)).toBe(false)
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

describe("personName", () => {
  it("prefers the public name to the e-mail address", () => {
    const username = "wren@example.org"

    expect(personName({ username, profile: { name: "Wren Dale" } })).toBe("Wren Dale")
    expect(personName({ username, profile: { name: null } })).toBe(username)
    expect(personName({ username })).toBe(username)
    expect(personName({ username: null })).toBeNull()
    expect(personName(null)).toBeNull()
  })
})
