import { describe, expect, it } from "vitest"
import { BAN_REASONS, REASON_GROUPS, type AccountBan } from "@@/models/Moderation"
import {
  BAN_REASON_GROUPS,
  formBanIssues,
  isSameFormBan,
  toBan,
  toFormBan,
  withGroupReasons,
  type FormBan
} from "#layers/moderation/app/utils/banForm"

const ID = "00000000-0000-4000-8000-00000000a001"
const ban: AccountBan = {
  reasons: ["personal_data", "harassment"],
  note: "<p>Delete it.</p>",
  createdAt: "2026-12-22T12:00:00Z",
  expiresAt: "2027-01-21T12:00:00Z"
}
const form = (overrides: Partial<FormBan> = {}): FormBan => ({ ...toFormBan(ban), ...overrides })
const codes = (value: FormBan) => formBanIssues(value).map(({ field, code }) => [field, code])

describe("toFormBan", () => {
  it("has nothing chosen without a ban", () => {
    expect(toFormBan(null)).toEqual({ reasons: [], duration: "", note: "" })
  })

  it("takes the reasons, the length and the note of a ban", () => {
    expect(toFormBan(ban)).toEqual({
      reasons: ["harassment", "personal_data"],
      duration: "30",
      note: "<p>Delete it.</p>"
    })
    expect(toFormBan({ ...ban, expiresAt: null, note: null })).toMatchObject({
      duration: "definitive",
      note: ""
    })
  })

  it("leaves a length that is not offered unchosen", () => {
    expect(toFormBan({ ...ban, expiresAt: "2026-12-27T12:00:00Z" }).duration).toBe("")
  })
})

describe("withGroupReasons", () => {
  it("offers each ban reason in one group", () => {
    expect(BAN_REASON_GROUPS.flatMap((group) => REASON_GROUPS[group])).toEqual(BAN_REASONS)
  })

  it("changes one group and keeps the others, in the order of the list", () => {
    const picked = withGroupReasons(form(), "respect", ["threats", "insults"])
    expect(picked.reasons).toEqual(["insults", "threats", "personal_data"])
    expect(withGroupReasons(picked, "content", []).reasons).toEqual(["insults", "threats"])
    expect(withGroupReasons(form(), "spam", ["spam"]).reasons).toEqual([
      "harassment",
      "personal_data",
      "spam"
    ])
  })
})

describe("toBan", () => {
  it("sends the days, or null for a definitive ban", () => {
    expect(toBan(ID, form())).toEqual({
      accountId: ID,
      reasons: ["harassment", "personal_data"],
      days: 30,
      note: "<p>Delete it.</p>"
    })
    expect(toBan(ID, form({ duration: "definitive" })).days).toBeNull()
  })

  it("leaves out an empty note", () => {
    expect(toBan(ID, form({ note: "<p></p>" }))).not.toHaveProperty("note")
  })
})

describe("formBanIssues", () => {
  it("lists what is missing in the order of the form", () => {
    expect(codes(toFormBan(null))).toEqual([
      ["reasons", "reason_required"],
      ["duration", "duration_required"],
      ["note", "note_required"]
    ])
    expect(codes(form())).toEqual([])
  })

  it("asks no note for spam alone, and refuses a long one", () => {
    expect(codes(form({ reasons: ["spam"], note: "" }))).toEqual([])
    expect(codes(form({ reasons: ["spam", "insults"], note: "" }))).toEqual([
      ["note", "note_required"]
    ])
    expect(codes(form({ note: `<p>${"a".repeat(501)}</p>` }))).toEqual([["note", "too_long"]])
  })
})

describe("isSameFormBan", () => {
  it("compares the three fields, an empty note being no note", () => {
    expect(isSameFormBan(form(), form())).toBe(true)
    expect(isSameFormBan(form({ note: "" }), form({ note: "<p></p>" }))).toBe(true)
    expect(isSameFormBan(form(), form({ note: "<p>Other</p>" }))).toBe(false)
    expect(isSameFormBan(form(), form({ duration: "7" }))).toBe(false)
    expect(isSameFormBan(form(), form({ reasons: ["spam"] }))).toBe(false)
  })
})
