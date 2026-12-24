import { existsSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { WORLD_SCENES } from "@@/models/World"
import { hasLinkedDate, landscapePath, previewPath, previewText } from "~/utils/linkPreview"

const PUBLIC = resolve(import.meta.dirname, "../../../public")

describe("landscapePath", () => {
  it("gives the world's landscape, the pines when it has none", () => {
    expect(landscapePath("tide")).toBe("/images/previews/tide.png")
    expect(landscapePath(undefined)).toBe("/images/previews/pines.png")
  })

  it.each([...WORLD_SCENES.map(landscapePath), "/images/previews/site.png"])(
    "has its picture saved: %s",
    (path) => {
      expect(existsSync(`${PUBLIC}${path}`), "run pnpm previews:build").toBe(true)
    }
  )
})

describe("hasLinkedDate", () => {
  it("wants a day, a month and a year", () => {
    expect(hasLinkedDate({ day: "3", month: "0", year: "0" })).toBe(true)
    expect(hasLinkedDate({ day: "3", month: "2" })).toBe(false)
    expect(hasLinkedDate({ day: "", month: "2", year: "7" })).toBe(false)
    expect(hasLinkedDate({})).toBe(false)
  })
})

describe("previewText", () => {
  it("gives the date, then the author's public name if they have one", () => {
    expect(previewText("3 Tertio 7", "Tarn Hollow")).toBe("3 Tertio 7 · Tarn Hollow")
    expect(previewText("3 Tertio 7", null)).toBe("3 Tertio 7")
    expect(previewText("3 Tertio 7", undefined)).toBe("3 Tertio 7")
  })
})

describe("previewPath", () => {
  it("keeps the date in the address when there is one", () => {
    expect(previewPath("/calendars/abc123", { day: 3, month: 0, year: -7 })).toBe(
      "/calendars/abc123?day=3&month=0&year=-7"
    )
    expect(previewPath("/calendars/abc123", null)).toBe("/calendars/abc123")
  })
})
