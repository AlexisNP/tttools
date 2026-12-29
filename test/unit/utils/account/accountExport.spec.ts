import { describe, expect, it } from "vitest"
import {
  accountBannerPath,
  accountCalendarPath,
  accountExportFileName,
  accountPortraitPath
} from "~/utils/account/accountExport"

const now = new Date(2026, 11, 22, 10, 30)

describe("account export file names", () => {
  it("names the archive after the site and the day", () => {
    expect(accountExportFileName(now)).toBe("tttools-data-2026-12-22.zip")
  })

  it("keeps two calendars of the same name apart", () => {
    expect(accountCalendarPath(4, "Calendrier de Léïm", now)).toBe(
      "calendars/4-calendrier-de-leim-2026-12-22.json"
    )
    expect(accountCalendarPath(5, "Calendrier de Léïm", now)).not.toBe(
      accountCalendarPath(4, "Calendrier de Léïm", now)
    )
  })

  it("names a banner after its world, with the image's own extension", () => {
    expect(accountBannerPath(3, "3/0b0e.webp")).toBe("banners/3.webp")
    expect(accountBannerPath(3, "3/0b0e.png")).toBe("banners/3.png")
  })

  it("names a portrait after its character", () => {
    expect(accountPortraitPath(9, "9/7c1d.webp")).toBe("portraits/9.webp")
  })
})
