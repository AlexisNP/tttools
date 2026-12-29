import { describe, expect, it } from "vitest"
import { imageIssues, isImageType } from "@@/models/Image"

describe("isImageType", () => {
  it("knows the stored types only, not inherited keys", () => {
    expect(isImageType("image/webp")).toBe(true)
    expect(isImageType("image/avif")).toBe(false)
    expect(isImageType("toString")).toBe(false)
  })
})

describe("imageIssues", () => {
  it("names the field and follows the limit it is given", () => {
    const file = { type: "image/png", size: 11 }
    expect(imageIssues(file, "map", 11)).toEqual([])
    expect(imageIssues(file, "map", 10)).toEqual([{ code: "too_large", field: "map" }])
    expect(imageIssues(null, "map", 10)).toEqual([{ code: "missing", field: "map" }])
  })
})
