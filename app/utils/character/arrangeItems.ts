import type { RelationshipArrow } from "~/utils/character/relationshipMap"
import type { Point } from "~/utils/character/relationshipPath"

export interface ItemSize {
  key: string
  width: number
  height: number
}

type Size = Pick<ItemSize, "width" | "height">
type Link = [number, number]

const LINK_LENGTH = { x: 300, y: 210 }
const MARGIN = { x: 70, y: 48 }
const ROOM = 1.6
const SETTLING_PASSES = 60
const SEPARATING_PASSES = 200
const COVERED_RADIUS = 60
const GROUP_GAP = 110
const WIDTH_TO_HEIGHT = 1.5

const triesFor = (count: number) => (count > 100 ? 3 : count > 60 ? 10 : 40)

function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

function neighboursOf(
  items: ItemSize[],
  arrows: Pick<RelationshipArrow, "start" | "end">[]
): number[][] {
  const indexes = new Map(items.map(({ key }, index) => [key, index]))
  const neighbours = items.map(() => new Set<number>())
  for (const { start, end } of arrows) {
    const from = indexes.get(start)
    const to = indexes.get(end)
    if (from === undefined || to === undefined || from === to) continue
    neighbours[from]!.add(to)
    neighbours[to]!.add(from)
  }
  return neighbours.map((linked) => [...linked])
}

function stepsFrom(first: number, neighbours: number[][]): Map<number, number> {
  const steps = new Map([[first, 0]])
  for (const [item, count] of steps) {
    for (const next of neighbours[item]!) {
      if (!steps.has(next)) steps.set(next, count + 1)
    }
  }
  return steps
}

function linkedGroups(neighbours: number[][]): number[][] {
  const seen = new Set<number>()
  return neighbours.flatMap((_, first) => {
    if (seen.has(first)) return []
    const group = [...stepsFrom(first, neighbours).keys()]
    for (const item of group) seen.add(item)
    return [group]
  })
}

function startingPlaces(count: number, attempt: number): Point[] {
  const random = seededRandom(attempt + 1)
  return Array.from({ length: count }, (_, index) => {
    if (attempt) return { x: random() * 2 - 1, y: random() * 2 - 1 }
    const angle = (2 * Math.PI * index) / count
    return { x: Math.cos(angle), y: Math.sin(angle) }
  })
}

function settle(start: Point[], steps: number[][]): Point[] {
  const places = [...start]
  for (let pass = 0; pass < SETTLING_PASSES; pass++) {
    for (const [item, place] of places.entries()) {
      let x = 0
      let y = 0
      let total = 0
      for (const [index, other] of places.entries()) {
        if (index === item) continue
        const wanted = steps[item]![index]!
        const weight = 1 / (wanted * wanted)
        const dx = place.x - other.x
        const dy = place.y - other.y
        const length = Math.hypot(dx, dy) || 0.01
        x += weight * (other.x + (dx / length) * wanted)
        y += weight * (other.y + (dy / length) * wanted)
        total += weight
      }
      places[item] = { x: x / total, y: y / total }
    }
  }
  return places
}

function turnFlat(places: Point[]): Point[] {
  const middleX = sum(places.map(({ x }) => x)) / places.length
  const middleY = sum(places.map(({ y }) => y)) / places.length
  const centred = places.map(({ x, y }) => ({ x: x - middleX, y: y - middleY }))
  const spreadX = sum(centred.map(({ x }) => x * x))
  const spreadY = sum(centred.map(({ y }) => y * y))
  const shared = sum(centred.map(({ x, y }) => x * y))
  const angle = -Math.atan2(2 * shared, spreadX - spreadY) / 2
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return centred.map(({ x, y }) => ({ x: x * cos - y * sin, y: x * sin + y * cos }))
}

function spread(places: Point[], sizes: Size[]): Point[] {
  const xs = places.map(({ x }) => x)
  const ys = places.map(({ y }) => y)
  const rooms = sizes.map(({ width, height }) => ({
    width: width + MARGIN.x,
    height: height + MARGIN.y
  }))
  const width = Math.max(...xs) - Math.min(...xs) + Math.max(...rooms.map((room) => room.width))
  const height = Math.max(...ys) - Math.min(...ys) + Math.max(...rooms.map((room) => room.height))
  const needed = sum(rooms.map((room) => room.width * room.height))
  const scale = Math.max(1, Math.sqrt((ROOM * needed) / (width * height)))
  return places.map(({ x, y }) => ({ x: x * scale, y: y * scale }))
}

function pushApart(a: Point, b: Point, sizeA: Size, sizeB: Size): boolean {
  const overlapX = (sizeA.width + sizeB.width) / 2 + MARGIN.x - Math.abs(a.x - b.x)
  const overlapY = (sizeA.height + sizeB.height) / 2 + MARGIN.y - Math.abs(a.y - b.y)
  if (overlapX <= 0.5 || overlapY <= 0.5) return false
  const axis = overlapX < overlapY ? "x" : "y"
  const push = (Math.min(overlapX, overlapY) / 2) * (a[axis] < b[axis] ? 1 : -1)
  a[axis] -= push
  b[axis] += push
  return true
}

function separate(places: Point[], sizes: Size[]): Point[] {
  const separated = places.map((place) => ({ ...place }))
  for (let pass = 0; pass < SEPARATING_PASSES; pass++) {
    let hasMoved = false
    for (let a = 0; a < separated.length; a++) {
      for (let b = a + 1; b < separated.length; b++) {
        if (pushApart(separated[a]!, separated[b]!, sizes[a]!, sizes[b]!)) hasMoved = true
      }
    }
    if (!hasMoved) break
  }
  return separated
}

function sideOf(a: Point, b: Point, point: Point): number {
  return (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x)
}

function countCrossings(places: Point[], links: Link[]): number {
  let count = 0
  for (const [index, [a, b]] of links.entries()) {
    for (const [c, d] of links.slice(index + 1)) {
      if (a === c || a === d || b === c || b === d) continue
      const [from, to, otherFrom, otherTo] = [places[a]!, places[b]!, places[c]!, places[d]!]
      if (
        sideOf(from, to, otherFrom) * sideOf(from, to, otherTo) < 0 &&
        sideOf(otherFrom, otherTo, from) * sideOf(otherFrom, otherTo, to) < 0
      ) {
        count++
      }
    }
  }
  return count
}

function countCovered(places: Point[], links: Link[]): number {
  let count = 0
  for (const [a, b] of links) {
    const from = places[a]!
    const dx = places[b]!.x - from.x
    const dy = places[b]!.y - from.y
    const squared = dx * dx + dy * dy || 1
    for (const [item, { x, y }] of places.entries()) {
      if (item === a || item === b) continue
      const along = ((x - from.x) * dx + (y - from.y) * dy) / squared
      if (along <= 0 || along >= 1) continue
      if (Math.hypot(x - from.x - along * dx, y - from.y - along * dy) < COVERED_RADIUS) count++
    }
  }
  return count
}

function arrangeGroup(sizes: Size[], neighbours: number[][]): Point[] {
  const count = sizes.length
  if (count === 1) return [{ x: 0, y: 0 }]
  const steps = neighbours.map((_, item) => {
    const found = stepsFrom(item, neighbours)
    return sizes.map((_size, other) => found.get(other)!)
  })
  const links = neighbours.flatMap((linked, a) =>
    linked.filter((b) => a < b).map((b): Link => [a, b])
  )

  let best: Point[] = []
  let bestScore = Infinity
  for (let attempt = 0; attempt < triesFor(count) && bestScore > 0; attempt++) {
    const settled = turnFlat(settle(startingPlaces(count, attempt), steps))
    const places = separate(
      spread(
        settled.map(({ x, y }) => ({ x: x * LINK_LENGTH.x, y: y * LINK_LENGTH.y })),
        sizes
      ),
      sizes
    )
    const score = countCrossings(places, links) + 2 * countCovered(places, links)
    if (score < bestScore) {
      best = places
      bestScore = score
    }
  }
  return best
}

function toBlock(group: number[], items: ItemSize[], neighbours: number[][]) {
  const positions = new Map(group.map((item, index) => [item, index]))
  const sizes = group.map((item) => items[item]!)
  const middles = arrangeGroup(
    sizes,
    group.map((item) => neighbours[item]!.map((next) => positions.get(next)!))
  )
  const corners = middles.map(({ x, y }, index) => ({
    x: x - sizes[index]!.width / 2,
    y: y - sizes[index]!.height / 2
  }))
  const left = Math.min(...corners.map(({ x }) => x))
  const top = Math.min(...corners.map(({ y }) => y))
  return {
    group,
    places: corners.map(({ x, y }) => ({ x: x - left, y: y - top })),
    width: Math.max(...corners.map(({ x }, index) => x + sizes[index]!.width)) - left,
    height: Math.max(...corners.map(({ y }, index) => y + sizes[index]!.height)) - top
  }
}

export function arrangeItems(
  items: ItemSize[],
  arrows: Pick<RelationshipArrow, "start" | "end">[]
): Point[] {
  const neighbours = neighboursOf(items, arrows)
  const blocks = linkedGroups(neighbours)
    .map((group) => toBlock(group, items, neighbours))
    .sort((a, b) => b.group.length - a.group.length)
  const area = sum(blocks.map(({ width, height }) => (width + GROUP_GAP) * (height + GROUP_GAP)))
  const rowWidth = Math.max(Math.sqrt(area * WIDTH_TO_HEIGHT), ...blocks.map(({ width }) => width))

  const arranged: Point[] = []
  let left = 0
  let top = 0
  let rowHeight = 0
  for (const { group, places, width, height } of blocks) {
    if (left && left + width > rowWidth) {
      left = 0
      top += rowHeight + GROUP_GAP
      rowHeight = 0
    }
    for (const [index, { x, y }] of places.entries()) {
      arranged[group[index]!] = { x: Math.round(left + x), y: Math.round(top + y) }
    }
    left += width + GROUP_GAP
    rowHeight = Math.max(rowHeight, height)
  }
  return arranged
}
