import { describe, expect, it } from "vitest"
import { arrangeItems, type ItemSize } from "~/utils/character/arrangeItems"

const CHARACTER = { width: 120, height: 92 }
const CATEGORY = { width: 192, height: 60 }
const EVENT = { width: 192, height: 104 }

const item = (index: number, size = CHARACTER): ItemSize => ({ key: `item-${index}`, ...size })
const link = (from: number, to: number) => ({ start: `item-${from}`, end: `item-${to}` })

function largeMap(count: number, linkCount: number) {
  const sizes = [CHARACTER, CHARACTER, CHARACTER, CATEGORY, EVENT]
  const items = Array.from({ length: count }, (_, index) => item(index, sizes[index % 5]))
  const arrows = Array.from({ length: linkCount }, (_, index) =>
    link((index * 7919) % count, (index * 104729 + 1 + Math.floor(index / count)) % count)
  )
  return { items, arrows }
}

function touching(items: ItemSize[], places: { x: number; y: number }[]) {
  const pairs: string[] = []
  for (const [a, first] of items.entries()) {
    for (const [b, second] of items.entries()) {
      if (b <= a) continue
      const isApart =
        places[a]!.x + first.width <= places[b]!.x ||
        places[b]!.x + second.width <= places[a]!.x ||
        places[a]!.y + first.height <= places[b]!.y ||
        places[b]!.y + second.height <= places[a]!.y
      if (!isApart) pairs.push(`${first.key} ${second.key}`)
    }
  }
  return pairs
}

const middle = ({ width, height }: ItemSize, { x, y }: { x: number; y: number }) => ({
  x: x + width / 2,
  y: y + height / 2
})

describe("arrangeItems", () => {
  it.each([
    [2, 1],
    [12, 13],
    [80, 110],
    [200, 600]
  ])("puts nothing on top of anything else with %i items and %i links", (count, linkCount) => {
    const { items, arrows } = largeMap(count, linkCount)
    const startedAt = performance.now()
    const places = arrangeItems(items, arrows)
    expect(performance.now() - startedAt).toBeLessThan(1000)
    expect(places).toHaveLength(count)
    expect(places.flatMap(({ x, y }) => [x, y]).every(Number.isInteger)).toBe(true)
    expect(touching(items, places)).toEqual([])
    expect(arrangeItems(items, arrows)).toEqual(places)
  })

  it("leaves room for a name between two or three items, without spreading them out", () => {
    for (const count of [2, 3]) {
      const items = Array.from({ length: count }, (_, index) => item(index))
      const places = arrangeItems(items, count === 2 ? [link(0, 1)] : [link(0, 1), link(1, 2)])
      const xs = places.map(({ x }) => x).toSorted((a, b) => a - b)
      for (const [index, x] of xs.slice(1).entries()) {
        expect(x - xs[index]!).toBeGreaterThan(250)
        expect(x - xs[index]!).toBeLessThan(400)
      }
    }
  })

  it("keeps linked items closer than the others", () => {
    const items = Array.from({ length: 5 }, (_, index) => item(index))
    const places = arrangeItems(items, [link(0, 1), link(1, 2), link(2, 3), link(3, 4)])
    const distance = (a: number, b: number) => {
      const [from, to] = [middle(items[a]!, places[a]!), middle(items[b]!, places[b]!)]
      return Math.hypot(from.x - to.x, from.y - to.y)
    }
    expect(distance(0, 1)).toBeLessThan(distance(0, 2))
    expect(distance(0, 2)).toBeLessThan(distance(0, 4))
  })

  it("puts two groups that are not linked side by side or one under the other", () => {
    const items = Array.from({ length: 6 }, (_, index) => item(index))
    const places = arrangeItems(items, [link(0, 2), link(2, 4), link(1, 3), link(3, 5)])
    const frame = (group: number[]) => ({
      left: Math.min(...group.map((index) => places[index]!.x)),
      right: Math.max(...group.map((index) => places[index]!.x + CHARACTER.width)),
      top: Math.min(...group.map((index) => places[index]!.y)),
      bottom: Math.max(...group.map((index) => places[index]!.y + CHARACTER.height))
    })
    const [even, odd] = [frame([0, 2, 4]), frame([1, 3, 5])]
    expect(
      even.right < odd.left ||
        odd.right < even.left ||
        even.bottom < odd.top ||
        odd.bottom < even.top
    ).toBe(true)
  })

  it("puts items without links in rows", () => {
    const items = Array.from({ length: 9 }, (_, index) => item(index))
    const places = arrangeItems(items, [])
    expect(touching(items, places)).toEqual([])
    expect(new Set(places.map(({ y }) => y)).size).toBeLessThan(5)
    expect(new Set(places.map(({ y }) => y)).size).toBeGreaterThan(1)
  })

  it("leaves room around an event that several characters reach, and around a category", () => {
    const items = [item(0, EVENT), item(1, CATEGORY), ...[2, 3, 4, 5, 6].map((id) => item(id))]
    const places = arrangeItems(
      items,
      [2, 3, 4, 5, 6].flatMap((id) => [link(id, 0), link(id, 1)])
    )
    expect(touching(items, places)).toEqual([])
  })

  it("ignores arrows towards what is not on the map, and arranges nothing when it is empty", () => {
    const items = [item(0), item(1)]
    expect(arrangeItems(items, [link(0, 9), link(0, 1)])).toEqual(arrangeItems(items, [link(0, 1)]))
    expect(arrangeItems([item(0)], [])).toEqual([{ x: 0, y: 0 }])
    expect(arrangeItems([], [])).toEqual([])
  })
})
