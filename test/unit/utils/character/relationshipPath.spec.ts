import { describe, expect, it } from "vitest"
import { relationshipPath, type Box } from "~/utils/character/relationshipPath"

const box = (x: number, y: number): Box => ({ x, y, width: 100, height: 60 })
const numbers = (path: string) =>
  path.match(/-?[\d.]+/g)!.map((value) => Math.round(Number(value) * 100) / 100)

describe("relationshipPath", () => {
  it("is straight when there is one arrow only", () => {
    const { path, label } = relationshipPath(box(0, 0), box(400, 0), false)
    expect(numbers(path)).toEqual([56, 0, 200, 0, 344, 0])
    expect(label).toEqual({ x: 200, y: 0 })
  })

  it("bows the two arrows of a pair away from each other", () => {
    const there = relationshipPath(box(0, 0), box(400, 0), true)
    const back = relationshipPath(box(400, 0), box(0, 0), true)
    expect(there.label.y).toBeGreaterThan(10)
    expect(back.label.y).toBeCloseTo(-there.label.y)
    expect(back.label.x).toBeCloseTo(there.label.x)
  })

  it("gives the end of the arrow and the way it points", () => {
    const right = relationshipPath(box(0, 0), box(400, 0), false)
    expect(right.end).toEqual({ x: 344, y: 0 })
    expect(right.angle).toBe(0)
    expect(relationshipPath(box(0, 0), box(0, 300), false).angle).toBeCloseTo(Math.PI / 2)
    expect(relationshipPath(box(0, 0), box(400, 0), true).angle).toBeLessThan(0)
  })

  it("starts and ends just outside each box, whatever the direction", () => {
    for (const [x, y] of [
      [400, 0],
      [0, 300],
      [-400, 300],
      [250, -260]
    ] as const) {
      const [startX, startY, , , endX, endY] = numbers(
        relationshipPath(box(0, 0), box(x, y), false).path
      )
      const reach = (dx: number, dy: number) => Math.max(Math.abs(dx) / 56, Math.abs(dy) / 36)
      expect(reach(startX!, startY!), `start towards ${x}, ${y}`).toBeCloseTo(1)
      expect(reach(endX! - x, endY! - y), `end towards ${x}, ${y}`).toBeCloseTo(1)
    }
  })

  it("draws something when the two boxes are at the same place", () => {
    for (const isMutual of [true, false]) {
      const { path, label } = relationshipPath(box(10, 10), box(10, 10), isMutual)
      expect(path).not.toMatch(/NaN|Infinity/)
      expect(Number.isFinite(label.x + label.y)).toBe(true)
    }
  })
})
