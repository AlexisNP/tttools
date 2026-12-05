import { describe, expect, it } from "vitest"
import type { Era } from "@@/models/Era"
import type { Moon } from "@@/models/Moon"
import { calendarFrame, moonPhaseAt, moonPhaseOn, moonPhaseStarts } from "#shared/utils/calendar"
import { date, frame, months } from "./fixtures"

type MoonCycle = Pick<Moon, "cycle" | "shift" | "rounding">

const moon = (cycle: number, rounding: Moon["rounding"] = "floor", shift = 0): MoonCycle => ({
  cycle,
  shift,
  rounding
})

/** Phase indices of the days `from` to `to` */
const phases = (cycle: MoonCycle, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => moonPhaseAt(cycle, from + i).index)

describe("moonPhaseAt", () => {
  it("goes through the 8 phases from a new moon on day 0", () => {
    expect(phases(moon(8), 0, 8)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 0])
    expect(moonPhaseAt(moon(8), 4)).toEqual({ index: 4, name: "full", age: 4 })
    expect(moonPhaseAt(moon(8), 6).name).toBe("lastQuarter")
  })

  it("rounds the place in the cycle by the moon's rule", () => {
    // Places in eighths of a 10-day cycle: 0, 0.8, 1.6, 2.4, 3.2, 4, 4.8, 5.6, 6.4, 7.2
    expect(phases(moon(10, "floor"), 0, 9)).toEqual([0, 0, 1, 2, 3, 4, 4, 5, 6, 7])
    expect(phases(moon(10, "round"), 0, 9)).toEqual([0, 1, 2, 2, 3, 4, 5, 6, 6, 7])
    expect(phases(moon(10, "ceil"), 0, 9)).toEqual([0, 1, 2, 3, 4, 4, 5, 6, 7, 0])
  })

  it("rounds the end of a cycle up to the next new moon", () => {
    // 7.6 eighths: the new moon with "round", the waning crescent with "floor"
    expect(moonPhaseAt(moon(20, "round"), 19).name).toBe("new")
    expect(moonPhaseAt(moon(20, "floor"), 19).name).toBe("waningCrescent")
  })

  it("is ahead by the shift, or behind for a negative one", () => {
    expect(moonPhaseAt(moon(8, "floor", 3), 1)).toMatchObject({ name: "full", age: 4 })
    expect(moonPhaseAt(moon(8, "floor", -3), 7)).toMatchObject({ name: "full", age: 4 })
    expect(moonPhaseAt(moon(8, "floor", 19), 0)).toMatchObject({ index: 3, age: 3 })
  })

  it("keeps going before day 0", () => {
    expect(phases(moon(8), -3, 0)).toEqual([5, 6, 7, 0])
    expect(moonPhaseAt(moon(8), -17).age).toBe(7)
  })

  it("follows cycles with decimals without drifting", () => {
    const ilia = moon(29.53, "round")

    // 100 cycles are exactly 2953 days: floating-point remainders would say 29.52999…
    expect(moonPhaseAt(ilia, 2953)).toEqual({ index: 0, name: "new", age: 0 })
    expect(moonPhaseAt(ilia, 2954).age).toBe(1)
    // Full from 3.5 to 4.5 eighths: ages 12.92 to 16.61
    expect(phases(ilia, 12, 17)).toEqual([3, 4, 4, 4, 4, 5])
    expect(moonPhaseAt(ilia, 30).age).toBe(0.47)
  })

  it("reads moons from the database, with numeric strings", () => {
    const stored = { cycle: "10" as unknown as number, shift: "2" as unknown as number }

    expect(moonPhaseAt({ ...stored, rounding: "floor" }, 3).age).toBe(5)
  })
})

describe("moonPhaseOn", () => {
  it("counts days from day 1 of the first month of year 0", () => {
    // Day 30 (1 Secundo), day 89 (1 Primo of year 1) and day -1 (31 Tertio of year -1)
    expect(moonPhaseOn(moon(10), date(1, 1, 0), frame).age).toBe(0)
    expect(moonPhaseOn(moon(10), date(1, 0, 1), frame).age).toBe(9)
    expect(moonPhaseOn(moon(10), date(31, 2, -1), frame).age).toBe(9)
  })

  it("does not count the days an era removes", () => {
    // The era ends on 12 Secundo, year 0, and the year with it: 1 Primo, year 1 is day 42
    const kings: Era = {
      name: "Âge des Rois",
      acronym: "AR",
      start: date(1, 0, 0),
      end: date(12, 1, 0),
      resetYears: false,
      endsYear: true
    }
    const cut = calendarFrame(months, [], [kings])

    expect(moonPhaseOn(moon(10), date(12, 1, 0), cut).age).toBe(1)
    expect(moonPhaseOn(moon(10), date(1, 0, 1), cut).age).toBe(2)
  })
})

describe("moonPhaseStarts", () => {
  it("lists the days the moon enters a phase, after the first day", () => {
    // Places in eighths of a 10-day cycle, floored: 0, 0, 1, 2, 3, 4, 4, 5, 6, 7, then 0 again
    expect(moonPhaseStarts(moon(10), 0, 10).map(({ days, phase }) => [days, phase.index])).toEqual([
      [2, 1],
      [3, 2],
      [4, 3],
      [5, 4],
      [7, 5],
      [8, 6],
      [9, 7],
      [10, 0]
    ])
  })

  it("lists nothing over a single phase", () => {
    expect(moonPhaseStarts(moon(10), 5, 6)).toEqual([])
    expect(moonPhaseStarts(moon(10), 5, 5)).toEqual([])
  })
})
