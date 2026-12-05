import { describe, expect, it } from "vitest"
import {
  MOON_CYCLE_MAX,
  MOON_DEFAULT_COLOR,
  MOON_DEFAULT_SHADOW_COLOR,
  MOON_NAME_MAX,
  hexColorSchema,
  moonIssues,
  moonNameKey,
  moonSchema
} from "@@/models/Moon"

describe("moonSchema", () => {
  it("trims the name, and defaults to a public, unshifted, rounded moon", () => {
    expect(moonSchema.parse({ name: "  Semetos ", cycle: 10 })).toEqual({
      name: "Semetos",
      cycle: 10,
      shift: 0,
      rounding: "round",
      color: MOON_DEFAULT_COLOR,
      shadowColor: MOON_DEFAULT_SHADOW_COLOR,
      hidden: false
    })
  })

  it("keeps every field, colours in lower case, and drops the id", () => {
    expect(
      moonSchema.parse({
        id: 4,
        name: "Ilia",
        cycle: 29.53,
        shift: -3,
        rounding: "floor",
        color: "#FEFCE8",
        shadowColor: "#4c1d95",
        hidden: true
      })
    ).toEqual({
      name: "Ilia",
      cycle: 29.53,
      shift: -3,
      rounding: "floor",
      color: "#fefce8",
      shadowColor: "#4c1d95",
      hidden: true
    })
  })

  it("refuses blank or long names", () => {
    const fails = (name: string) => !moonSchema.safeParse({ name, cycle: 10 }).success

    expect(fails("   ")).toBe(true)
    expect(fails("a".repeat(MOON_NAME_MAX + 1))).toBe(true)
    expect(fails("a".repeat(MOON_NAME_MAX))).toBe(false)
  })

  it("takes cycles from 1 day to the maximum, with up to 2 decimals", () => {
    const fails = (cycle: unknown) => !moonSchema.safeParse({ name: "Ilia", cycle }).success

    expect(fails(undefined)).toBe(true)
    expect(fails(0.5)).toBe(true)
    expect(fails(1)).toBe(false)
    expect(fails(29.53)).toBe(false)
    expect(fails(0.1 + 0.2 + 10)).toBe(false)
    expect(fails(29.531)).toBe(true)
    expect(fails(MOON_CYCLE_MAX)).toBe(false)
    expect(fails(MOON_CYCLE_MAX + 1)).toBe(true)
    expect(fails("10")).toBe(true)
  })

  it("takes whole shifts, either way", () => {
    const fails = (shift: unknown) =>
      !moonSchema.safeParse({ name: "Ilia", cycle: 10, shift }).success

    expect(fails(-12)).toBe(false)
    expect(fails(1.5)).toBe(true)
    expect(fails(MOON_CYCLE_MAX + 1)).toBe(true)
  })

  it("refuses unknown rounding rules, colours and hidden flags", () => {
    const fails = (moon: object) =>
      !moonSchema.safeParse({ name: "Ilia", cycle: 10, ...moon }).success

    expect(fails({ rounding: "trunc" })).toBe(true)
    expect(fails({ color: "lime" })).toBe(true)
    expect(fails({ shadowColor: "#fff" })).toBe(true)
    expect(fails({ hidden: "yes" })).toBe(true)
  })
})

describe("hexColorSchema", () => {
  it("takes #rrggbb colours only, in lower case", () => {
    expect(hexColorSchema.parse("#A1b2C3")).toBe("#a1b2c3")
    expect(hexColorSchema.safeParse("a1b2c3").success).toBe(false)
    expect(hexColorSchema.safeParse("#a1b2c3ff").success).toBe(false)
    expect(hexColorSchema.safeParse("#a1b2cg").success).toBe(false)
  })
})

describe("moonIssues", () => {
  it("finds moons with the same name, trimmed and ignoring case", () => {
    expect(moonNameKey(" Ilia ")).toBe("ilia")
    expect(moonIssues([{ name: "Ilia" }, { name: "Semetos" }, { name: " ilia" }])).toEqual([
      { code: "same_name", moon: 2, field: "name" }
    ])
  })

  it("leaves blank names to the schema", () => {
    expect(moonIssues([{ name: "" }, { name: " " }])).toEqual([])
  })
})
