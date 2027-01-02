export interface Point {
  x: number
  y: number
}

export interface Box extends Point {
  width: number
  height: number
}

const BOW = 56
const GAP = 6

function edgeOfBox({ x, y, width, height }: Box, toward: Point): Point {
  const dx = toward.x - x
  const dy = toward.y - y
  const scale = Math.min(
    dx ? (width / 2 + GAP) / Math.abs(dx) : Infinity,
    dy ? (height / 2 + GAP) / Math.abs(dy) : Infinity,
    1
  )
  return { x: x + dx * scale, y: y + dy * scale }
}

export function relationshipPath(
  from: Box,
  to: Box,
  isMutual: boolean
): { path: string; label: Point; end: Point; angle: number } {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy) || 1
  const bow = isMutual ? BOW : 0
  const control = {
    x: (from.x + to.x) / 2 - (dy / length) * bow,
    y: (from.y + to.y) / 2 + (dx / length) * bow
  }
  const start = edgeOfBox(from, control)
  const end = edgeOfBox(to, control)
  return {
    path: `M${start.x},${start.y} Q${control.x},${control.y} ${end.x},${end.y}`,
    label: {
      x: (start.x + 2 * control.x + end.x) / 4,
      y: (start.y + 2 * control.y + end.y) / 4
    },
    end,
    angle: Math.atan2(end.y - control.y, end.x - control.x)
  }
}
