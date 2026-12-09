import { describe, expect, it } from "vitest"
import { bannerChange, fitBannerSize, toFormBanner, type FormBanner } from "~/utils/worldBannerForm"

describe("fitBannerSize", () => {
  it("shrinks a wide or tall image to 1920 px on its longest side, keeping its ratio", () => {
    expect(fitBannerSize(4000, 1000)).toEqual({ width: 1920, height: 480 })
    expect(fitBannerSize(1000, 4000)).toEqual({ width: 480, height: 1920 })
    expect(fitBannerSize(3840, 3840)).toEqual({ width: 1920, height: 1920 })
  })

  it("never enlarges a small image", () => {
    expect(fitBannerSize(800, 600)).toEqual({ width: 800, height: 600 })
    expect(fitBannerSize(1920, 1080)).toEqual({ width: 1920, height: 1080 })
  })

  it("keeps at least one pixel on each side", () => {
    expect(fitBannerSize(3, 10000)).toEqual({ width: 1, height: 1920 })
  })

  it("takes another limit", () => {
    expect(fitBannerSize(1000, 500, 100)).toEqual({ width: 100, height: 50 })
  })
})

describe("toFormBanner", () => {
  it("holds the stored path, or none", () => {
    expect(toFormBanner("1/a.webp")).toEqual({ kind: "stored", path: "1/a.webp" })
    expect(toFormBanner(null)).toEqual({ kind: "none" })
    expect(toFormBanner(undefined)).toEqual({ kind: "none" })
    expect(toFormBanner("")).toEqual({ kind: "none" })
  })
})

describe("bannerChange", () => {
  const fresh: FormBanner = { kind: "new", blob: new Blob(["x"], { type: "image/webp" }) }

  it("keeps a stored banner left as it is", () => {
    expect(bannerChange("1/a.webp", { kind: "stored", path: "1/a.webp" })).toBe("keep")
  })

  it("uploads a new image, with or without a stored banner", () => {
    expect(bannerChange("1/a.webp", fresh)).toBe("upload")
    expect(bannerChange(null, fresh)).toBe("upload")
  })

  it("removes a stored banner the form took off", () => {
    expect(bannerChange("1/a.webp", { kind: "none" })).toBe("remove")
  })

  it("does nothing without a banner before or after", () => {
    expect(bannerChange(null, { kind: "none" })).toBe("keep")
    expect(bannerChange(undefined, { kind: "none" })).toBe("keep")
  })
})
