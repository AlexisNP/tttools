import { describe, expect, it } from "vitest"
import { MOON_MAX, type Moon } from "@@/models/Moon"
import {
  MOON_COLORS,
  NEW_MOON_CYCLE,
  areValidFormMoons,
  formMoonIssues,
  isValidFormMoon,
  moonPreview,
  newFormMoon,
  toFormMoons,
  toMoons,
  type FormMoon
} from "~/utils/moonForm"
import { date, frame } from "./calendar/fixtures"

const moon = (overrides: Partial<FormMoon> = {}): FormMoon => ({
  name: "Semetos",
  cycle: 10,
  shift: 0,
  rounding: "floor",
  color: "#fefce8",
  shadowColor: "#5b5e3c",
  hidden: false,
  ...overrides
})

describe("moons in the forms", () => {
  it("keep their order, then go to the API without ids, names trimmed", () => {
    const stored: Moon[] = [
      { id: 7, ...moon({ name: "Nox", hidden: true }) } as Moon,
      { id: 3, ...moon({ cycle: "29.53" as unknown as number, shift: -2 }) } as Moon
    ]

    const form = toFormMoons(stored)
    expect(form.map(({ name, cycle, shift }) => [name, cycle, shift])).toEqual([
      ["Nox", 10, 0],
      ["Semetos", 29.53, -2]
    ])

    form[1]!.name = "  Ilia "
    expect(toMoons(form)).toEqual([
      moon({ name: "Nox", hidden: true }),
      moon({ name: "Ilia", cycle: 29.53, shift: -2 })
    ])
  })

  it("need a name, a cycle with 2 decimals at most and a whole shift", () => {
    expect(isValidFormMoon(moon())).toBe(true)
    expect(isValidFormMoon(moon({ name: "  " }))).toBe(false)
    expect(isValidFormMoon(moon({ cycle: "" }))).toBe(false)
    expect(isValidFormMoon(moon({ cycle: 0.5 }))).toBe(false)
    expect(isValidFormMoon(moon({ cycle: 29.531 }))).toBe(false)
    expect(isValidFormMoon(moon({ shift: "" }))).toBe(false)
    expect(isValidFormMoon(moon({ shift: 1.5 }))).toBe(false)
    expect(isValidFormMoon(moon({ shift: "-4" }))).toBe(true)
  })

  it("need distinct names, and 12 moons at most", () => {
    const twice = [moon(), moon({ name: " SEMETOS" })]
    expect(formMoonIssues(twice)).toEqual([{ code: "same_name", moon: 1, field: "name" }])
    expect(areValidFormMoons(twice)).toBe(false)
    expect(areValidFormMoons([moon(), moon({ name: "Nox", cycle: "" })])).toBe(false)

    const many = Array.from({ length: MOON_MAX + 1 }, (_, i) => moon({ name: `Lune ${i}` }))
    expect(areValidFormMoons(many)).toBe(false)
    expect(areValidFormMoons(many.slice(1))).toBe(true)
  })

  it("give a new moon a month-long cycle, in colours no other moon has", () => {
    expect(newFormMoon(" Ilia ", [])).toEqual({
      name: "Ilia",
      cycle: NEW_MOON_CYCLE,
      shift: 0,
      rounding: "round",
      color: MOON_COLORS[0]![0],
      shadowColor: MOON_COLORS[0]![1],
      hidden: false
    })
    expect(newFormMoon("Nox", [moon({ color: MOON_COLORS[0]![0].toUpperCase() })])).toMatchObject({
      color: MOON_COLORS[1]![0],
      shadowColor: MOON_COLORS[1]![1]
    })
    const all = MOON_COLORS.map(([color]) => moon({ color }))
    expect(newFormMoon("Nox", all).color).toBe(MOON_COLORS[0]![0])
  })

  it("have a distinct colour for each moon a calendar may have", () => {
    expect(MOON_COLORS).toHaveLength(MOON_MAX)
    expect(new Set(MOON_COLORS.map(([color]) => color)).size).toBe(MOON_MAX)
  })
})

describe("moonPreview", () => {
  // Today, 10 Secundo 5, is day 484: an 8-day moon is 4 days in, full
  const today = date(10, 1, 5)
  const brief = (preview: ReturnType<typeof moonPreview>) =>
    preview.phases.map(({ date, phase }) => `${phase.index}:${date.day}/${date.month}`)

  it("lists today's phase, then each other one on the day the moon enters it", () => {
    const preview = moonPreview(moon({ cycle: 8, rounding: "round" }), today, frame)

    expect(brief(preview)).toEqual([
      "4:10/1",
      "5:11/1",
      "6:12/1",
      "7:13/1",
      "0:14/1",
      "1:15/1",
      "2:16/1",
      "3:17/1"
    ])
    // Full again on day 492, 18 Secundo
    expect(preview.nextFull).toEqual(date(18, 1, 5))
  })

  it("skips the phases a short cycle never shows, the full moon maybe", () => {
    // Places 0, 2, 4 and 6 eighths
    expect(brief(moonPreview(moon({ cycle: 4 }), today, frame))).toEqual([
      "0:10/1",
      "2:11/1",
      "4:12/1",
      "6:13/1"
    ])
    // Places 0, 2.67 and 5.33 eighths, floored (today is 1 day in): no full moon
    const short = moonPreview(moon({ cycle: 3 }), today, frame)
    expect(short.phases.map(({ phase }) => phase.name)).toEqual([
      "firstQuarter",
      "waningGibbous",
      "new"
    ])
    expect(short.nextFull).toBeUndefined()
  })

  it("finds the next full moon across the year's end", () => {
    // A 100-day moon, new on 10 Secundo 5 (day 484 + 16 = 500): full 50 days on, day 534
    const preview = moonPreview(moon({ cycle: 100, shift: 16 }), today, frame)

    expect(preview.phases).toHaveLength(8)
    expect(preview.nextFull).toEqual(date(1, 0, 6))
  })
})
