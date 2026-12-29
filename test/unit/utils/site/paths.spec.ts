import { describe, expect, it } from "vitest"
import { calendarPath, siteHref } from "~/utils/site/paths"

const SITE = "https://calendars.test"

describe("siteHref", () => {
  it("gives the same address with or without a slash after the site's", () => {
    expect(siteHref("/explore", SITE)).toBe(`${SITE}/explore`)
    expect(siteHref("/explore", `${SITE}/`)).toBe(`${SITE}/explore`)
    expect(siteHref("/", SITE)).toBe(`${SITE}/`)
  })
})

describe("calendarPath", () => {
  it("escapes the calendar's public id", () => {
    expect(calendarPath("a/b?c")).toBe("/calendars/a%2Fb%3Fc")
  })
})
