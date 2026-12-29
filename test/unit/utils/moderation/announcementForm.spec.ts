import { describe, expect, it } from "vitest"
import {
  ANNOUNCEMENT_DURATIONS,
  formAnnouncementIssues,
  toAnnouncementRequest,
  toFormAnnouncement
} from "#layers/moderation/app/utils/announcementForm"

describe("the announcement in its form", () => {
  it("starts empty, for three hours", () => {
    expect(toFormAnnouncement()).toEqual({ textFr: "", textEn: "", duration: "3" })
  })

  it("offers each duration, then no end", () => {
    expect(ANNOUNCEMENT_DURATIONS).toEqual(["1", "3", "24", "72", "168", "none"])
  })

  it("is sent with its hours, or none until an admin removes it", () => {
    const form = { textFr: "<p>Bonjour</p>", textEn: "<p>Hello</p>" }
    expect(toAnnouncementRequest({ ...form, duration: "72" })).toEqual({ ...form, hours: 72 })
    expect(toAnnouncementRequest({ ...form, duration: "none" })).toEqual({ ...form, hours: null })
  })

  it("needs a text in each language, 160 characters at most", () => {
    const form = toFormAnnouncement()
    expect(formAnnouncementIssues({ ...form, textFr: "<p></p>" })).toEqual([
      { code: "text_required", field: "textFr" },
      { code: "text_required", field: "textEn" }
    ])
    expect(
      formAnnouncementIssues({
        ...form,
        textFr: `<p>${"a".repeat(160)}</p>`,
        textEn: `<p>${"a".repeat(161)}</p>`
      })
    ).toEqual([{ code: "too_long", field: "textEn" }])
  })
})
