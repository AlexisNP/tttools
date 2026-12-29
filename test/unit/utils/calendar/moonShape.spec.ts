import { describe, expect, it } from "vitest"
import { moonLitPath } from "~/utils/calendar/moonShape"

// A moon of radius 9 centred on (10, 10): its top is (10, 1) and its bottom (10, 19).
// 6.364 is 9·cos(45°), the half-width of a crescent's or a gibbous moon's terminator
describe("moonLitPath", () => {
  it("lights nothing at new moon, and the whole disc at full moon", () => {
    expect(moonLitPath(0)).toBe("")
    expect(moonLitPath(4)).toBe("M 10 1 A 9 9 0 1 1 10 19 A 9 9 0 1 1 10 1 Z")
  })

  it("lights the right side while waxing, the terminator bulging right then left", () => {
    expect(moonLitPath(1)).toBe("M 10 1 A 9 9 0 0 1 10 19 A 6.364 9 0 0 0 10 1 Z")
    expect(moonLitPath(2)).toBe("M 10 1 A 9 9 0 0 1 10 19 A 0 9 0 0 0 10 1 Z")
    expect(moonLitPath(3)).toBe("M 10 1 A 9 9 0 0 1 10 19 A 6.364 9 0 0 1 10 1 Z")
  })

  it("lights the left side while waning, the terminator bulging right then left", () => {
    expect(moonLitPath(5)).toBe("M 10 1 A 9 9 0 0 0 10 19 A 6.364 9 0 0 0 10 1 Z")
    expect(moonLitPath(6)).toBe("M 10 1 A 9 9 0 0 0 10 19 A 0 9 0 0 0 10 1 Z")
    expect(moonLitPath(7)).toBe("M 10 1 A 9 9 0 0 0 10 19 A 6.364 9 0 0 1 10 1 Z")
  })

  it("takes other sizes, and wraps phases around the cycle", () => {
    expect(moonLitPath(2, 5, 6, 6)).toBe("M 6 1 A 5 5 0 0 1 6 11 A 0 5 0 0 0 6 1 Z")
    expect(moonLitPath(9)).toBe(moonLitPath(1))
    expect(moonLitPath(-1)).toBe(moonLitPath(7))
  })
})
