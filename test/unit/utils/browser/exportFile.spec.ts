import { describe, expect, it } from "vitest"
import { strToU8, zipSync } from "fflate"
import { exportFileName, isZip } from "~/utils/browser/exportFile"

describe("exportFileName", () => {
  const day = new Date(2026, 11, 6, 23, 59)

  it("names the file after the calendar and the local day it is made", () => {
    expect(exportFileName("Calendar of Harptos", day, "json", "calendar")).toBe(
      "calendar-of-harptos-2026-12-06.json"
    )
    expect(exportFileName("Calendar of Harptos", new Date(2026, 0, 2), "zip", "calendar")).toBe(
      "calendar-of-harptos-2026-01-02.zip"
    )
  })

  it("names an image too", () => {
    expect(exportFileName("Équipage et rivaux", day, "png", "map")).toBe(
      "equipage-et-rivaux-2026-12-06.png"
    )
  })

  it("keeps lowercase letters, digits and single dashes only", () => {
    expect(exportFileName("  Calendrier Républicain (an II) ! ", day, "json", "calendar")).toBe(
      "calendrier-republicain-an-ii-2026-12-06.json"
    )
    expect(exportFileName("Selûne & Faerûn — 1492", day, "json", "calendar")).toBe(
      "selune-faerun-1492-2026-12-06.json"
    )
  })

  it("shortens long names, and falls back when no such letter is left", () => {
    const name = exportFileName(`${"a".repeat(59)} b`, day, "json", "calendar")
    expect(name).toBe(`${"a".repeat(59)}-2026-12-06.json`)
    expect(exportFileName("暦", day, "json", "calendar")).toBe("calendar-2026-12-06.json")
    expect(exportFileName("", day, "zip", "calendar")).toBe("calendar-2026-12-06.zip")
  })
})

describe("isZip", () => {
  it("tells a zip by its first bytes", () => {
    expect(isZip(zipSync({ "leim.json": strToU8("{}") }))).toBe(true)
    expect(isZip(strToU8("PK broken"))).toBe(false)
    expect(isZip(strToU8("{}"))).toBe(false)
    expect(isZip(new Uint8Array())).toBe(false)
  })
})
