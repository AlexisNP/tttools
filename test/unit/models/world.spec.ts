import { describe, expect, it } from "vitest"
import { WORLD_BANNER_MAX_BYTES, isWorldBannerType, worldBannerIssues } from "@@/models/World"

const MIB = 1024 * 1024

describe("worldBannerIssues", () => {
  it("asks for a file when there is none, or an empty one", () => {
    expect(worldBannerIssues(null)).toEqual([{ code: "missing", field: "banner" }])
    expect(worldBannerIssues(undefined)).toEqual([{ code: "missing", field: "banner" }])
    expect(worldBannerIssues({ type: "image/webp", size: 0 })).toEqual([
      { code: "missing", field: "banner" }
    ])
  })

  it("accepts a WebP, JPEG or PNG image up to the limit", () => {
    expect(worldBannerIssues({ type: "image/webp", size: 1024 })).toEqual([])
    expect(worldBannerIssues({ type: "image/jpeg", size: WORLD_BANNER_MAX_BYTES })).toEqual([])
    expect(worldBannerIssues({ type: "image/png", size: 1 })).toEqual([])
  })

  it("refuses other types", () => {
    expect(worldBannerIssues({ type: "image/gif", size: 1024 })).toEqual([
      { code: "wrong_type", field: "banner" }
    ])
    expect(worldBannerIssues({ type: "", size: 1024 })).toEqual([
      { code: "wrong_type", field: "banner" }
    ])
  })

  it("refuses a file over the limit", () => {
    expect(worldBannerIssues({ type: "image/png", size: 4 * MIB })).toEqual([
      { code: "too_large", field: "banner" }
    ])
  })

  it("gives both issues, type first", () => {
    expect(worldBannerIssues({ type: "image/gif", size: 4 * MIB })).toEqual([
      { code: "wrong_type", field: "banner" },
      { code: "too_large", field: "banner" }
    ])
  })
})

describe("isWorldBannerType", () => {
  it("knows the stored types only, not inherited keys", () => {
    expect(isWorldBannerType("image/webp")).toBe(true)
    expect(isWorldBannerType("image/avif")).toBe(false)
    expect(isWorldBannerType("toString")).toBe(false)
  })
})
