import { describe, expect, it } from "vitest"
import { isLinkAddress } from "~/lib/editor"

describe("isLinkAddress", () => {
  it.each([
    "https://example.com",
    "HTTP://example.com/a?b=c#d",
    "mailto:hello@example.com",
    "/",
    "/rules",
    "/calendars/abc?x=1"
  ])("accepts %s", (address) => expect(isLinkAddress(address)).toBe(true))

  it.each([
    "",
    "example.com",
    "https://",
    "https:///example.com",
    "https://example.com/a b",
    "mailto:",
    "javascript:alert(1)",
    "data:text/html,hello",
    "//example.com",
    "/\\example.com",
    "/\t/example.com",
    "https://example.com\njavascript:alert(1)"
  ])("refuses %j", (address) => expect(isLinkAddress(address)).toBe(false))
})
