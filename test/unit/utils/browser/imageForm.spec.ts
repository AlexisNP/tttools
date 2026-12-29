import { describe, expect, it } from "vitest"
import { imageChange, fitImageSize, toFormImage, type FormImage } from "~/utils/browser/imageForm"

describe("fitImageSize", () => {
  it("shrinks a wide or tall image to the limit on its longest side, keeping its ratio", () => {
    expect(fitImageSize(4000, 1000, 1920)).toEqual({ width: 1920, height: 480 })
    expect(fitImageSize(1000, 4000, 1920)).toEqual({ width: 480, height: 1920 })
    expect(fitImageSize(3840, 3840, 1920)).toEqual({ width: 1920, height: 1920 })
  })

  it("never enlarges a small image", () => {
    expect(fitImageSize(800, 600, 1920)).toEqual({ width: 800, height: 600 })
    expect(fitImageSize(1920, 1080, 1920)).toEqual({ width: 1920, height: 1080 })
  })

  it("keeps at least one pixel on each side", () => {
    expect(fitImageSize(3, 10000, 1920)).toEqual({ width: 1, height: 1920 })
  })
})

describe("toFormImage", () => {
  it("holds the stored path, or none", () => {
    expect(toFormImage("1/a.webp")).toEqual({ kind: "stored", path: "1/a.webp" })
    expect(toFormImage(null)).toEqual({ kind: "none" })
    expect(toFormImage(undefined)).toEqual({ kind: "none" })
    expect(toFormImage("")).toEqual({ kind: "none" })
  })
})

describe("imageChange", () => {
  const fresh: FormImage = { kind: "new", blob: new Blob(["x"], { type: "image/webp" }) }

  it("keeps a stored image left as it is", () => {
    expect(imageChange("1/a.webp", { kind: "stored", path: "1/a.webp" })).toBe("keep")
  })

  it("uploads a new image, with or without a stored image", () => {
    expect(imageChange("1/a.webp", fresh)).toBe("upload")
    expect(imageChange(null, fresh)).toBe("upload")
  })

  it("removes a stored image the form took off", () => {
    expect(imageChange("1/a.webp", { kind: "none" })).toBe("remove")
  })

  it("does nothing without an image before or after", () => {
    expect(imageChange(null, { kind: "none" })).toBe("keep")
    expect(imageChange(undefined, { kind: "none" })).toBe("keep")
  })
})
