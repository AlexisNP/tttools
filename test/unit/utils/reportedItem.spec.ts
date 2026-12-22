import { describe, expect, it } from "vitest"
import { reportedItemKey, reportedItemLink } from "#layers/moderation/app/utils/reportedItem"

const content = { target: "event" as const, targetId: 9, account: null }
const account = (id: string) => ({
  target: "account" as const,
  targetId: null,
  account: { id, username: null }
})

describe("a reported item", () => {
  it("links to its reports, or to the account", () => {
    expect(reportedItemLink(content)).toBe("/admin/reports/event/9")
    expect(reportedItemLink(account("a1"))).toBe("/admin/accounts/a1")
  })

  it("has its own key, two accounts included", () => {
    expect(reportedItemKey(content)).toBe("event-9")
    expect(reportedItemKey(account("a1"))).not.toBe(reportedItemKey(account("a2")))
  })
})
