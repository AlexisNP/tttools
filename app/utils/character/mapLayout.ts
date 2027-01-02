import type { RPGColor } from "@@/models/Color"
import type { MapItem, MapRelationship } from "@@/models/RelationshipMaps"
import { targetName } from "~/utils/character/relationshipForm"
import {
  groupRelationships,
  itemKey,
  type RelationshipArrow
} from "~/utils/character/relationshipMap"
import { relationshipPath, type Box, type Point } from "~/utils/character/relationshipPath"

const SANS = '"Zen Kaku Gothic New", system-ui, sans-serif'
const SERIF = '"Bacasime Antique", Georgia, serif'
export const MAP_FONTS = {
  title: { font: `400 32px ${SERIF}`, line: 38 },
  world: { font: `400 14px ${SANS}`, line: 20 },
  name: { font: `500 14px ${SANS}`, line: 17.5 },
  date: { font: `500 12px ${SANS}`, line: 16.8 },
  arrow: { font: `400 13px ${SANS}`, line: 18 }
} as const
export type MapFont = keyof typeof MAP_FONTS
export type MeasureText = (text: string, font: MapFont) => number

export const MAP_SIZES = {
  padding: 48,
  icon: 14,
  eye: 18,
  picture: 64,
  pictureGap: 6,
  eventGap: 4,
  dateIcon: 20,
  maxScale: 2
} as const
const TITLE_GAP = 28
const MIN_WIDTH = 480
const MAX_SIDE = 8192
const MAX_AREA = 16_000_000

const CHARACTER = { width: 120, inset: { x: 6, y: 6 } }
const TILE = { min: 144, max: 192 }
const EVENT_LINES = 3
const NAME_WIDTH = 164
const NAME_EDGE = 6
const NAME_GAP = 2

export function imageScale(width: number, height: number): number {
  return Math.min(
    MAP_SIZES.maxScale,
    MAX_SIDE / Math.max(width, height),
    Math.sqrt(MAX_AREA / (width * height))
  )
}

export function wrapText(
  text: string,
  width: number,
  measure: (text: string) => number,
  indent = 0
): string[] {
  const lines: string[] = []
  let line = ""
  const room = () => width - (lines.length ? 0 : indent)
  for (const [, space, word] of text.trim().matchAll(/( *)([^ -]*-+|[^ -]+)/g)) {
    const longer = line && space ? `${line} ${word}` : line + word
    if (measure(longer) <= room()) {
      line = longer
      continue
    }
    if (line || indent) lines.push(line)
    line = ""
    for (const letter of word!) {
      if (line && measure(line + letter) > room()) {
        lines.push(line)
        line = ""
      }
      line += letter
    }
  }
  return line ? [...lines, line] : lines
}

export function cutLines(
  lines: string[],
  max: number,
  width: number,
  measure: (text: string) => number
): string[] {
  if (lines.length <= max) return lines
  const last = [...lines[max - 1]!]
  while (last.length && measure(`${last.join("").trimEnd()}…`) > width) last.pop()
  return [...lines.slice(0, max - 1), `${last.join("").trimEnd()}…`]
}

export interface Frame extends Point {
  width: number
  height: number
}

export interface LaidItem extends Frame {
  key: string
  target: MapItem["target"]
  inset: Point
  hasEye: boolean
  lines: string[]
  dateLines: string[]
}

export interface LaidName extends Frame {
  color: RPGColor | null
  hasEye: boolean
  lines: string[]
}

export interface LaidArrow {
  arrow: RelationshipArrow
  path: string
  end: Point
  angle: number
  names: LaidName[]
}

export interface MapLayout {
  width: number
  height: number
  origin: Point
  title: string[]
  world: string[]
  items: LaidItem[]
  arrows: LaidArrow[]
}

function layItem({ target, x, y }: MapItem, measure: MeasureText): LaidItem {
  const key = itemKey(target)
  const name = targetName(target)
  const { event } = target
  const hasEye = target.isPrivate && !event?.isOrphaned
  const indent = hasEye ? MAP_SIZES.eye : 0
  const ofName = (text: string) => measure(text, "name")
  const ofDate = (text: string) => measure(text, "date")

  if (target.type === "character") {
    const { width, inset } = CHARACTER
    const lines = wrapText(name, width - 2 * inset.x, ofName, indent)
    const height =
      2 * inset.y + MAP_SIZES.picture + MAP_SIZES.pictureGap + lines.length * MAP_FONTS.name.line
    return { key, target, x, y, width, height, inset, hasEye, lines, dateLines: [] }
  }

  const border = hasEye || target.color === "white" ? 1 : 0
  const inset = event ? { x: 10 + border, y: 8 + border } : { x: 17, y: 11 }
  const dateIcons = event ? MAP_SIZES.dateIcon * (event.repeats ? 2 : 1) : 0
  const natural = Math.max(indent + ofName(name), event ? dateIcons + ofDate(event.writtenDate) : 0)
  const width = Math.min(Math.max(Math.ceil(natural) + 2 * inset.x, TILE.min), TILE.max)
  const room = width - 2 * inset.x
  const wrapped = wrapText(name, room, ofName, indent)
  const lines = event ? cutLines(wrapped, EVENT_LINES, room, ofName) : wrapped
  const dateLines = event ? wrapText(event.writtenDate, room - dateIcons, ofDate) : []
  const dates = event
    ? MAP_SIZES.eventGap + Math.max(MAP_SIZES.icon, dateLines.length * MAP_FONTS.date.line)
    : 0
  const height = 2 * inset.y + lines.length * MAP_FONTS.name.line + dates
  return { key, target, x, y, width, height, inset, hasEye, lines, dateLines }
}

function layNames(arrow: RelationshipArrow, middle: Point, measure: MeasureText): LaidName[] {
  const ofArrow = (text: string) => measure(text, "arrow")
  const sized = arrow.names.map(({ name, hidden, color }) => {
    const indent = hidden ? MAP_SIZES.eye : 0
    const lines = wrapText(name, NAME_WIDTH, ofArrow, indent)
    const widths = lines.map((line, index) => ofArrow(line) + (index ? 0 : indent))
    return {
      color: color ?? null,
      hasEye: hidden,
      lines,
      width: Math.max(...widths) + 2 * NAME_EDGE,
      height: lines.length * MAP_FONTS.arrow.line
    }
  })
  const total = sized.reduce((sum, { height }) => sum + height + NAME_GAP, -NAME_GAP)
  let top = middle.y - total / 2
  return sized.map((name) => {
    const laid = { ...name, x: middle.x - name.width / 2, y: top }
    top += name.height + NAME_GAP
    return laid
  })
}

export function layMap(
  {
    name,
    world,
    items,
    relationships
  }: { name: string; world: string; items: MapItem[]; relationships: MapRelationship[] },
  measure: MeasureText
): MapLayout {
  const laidItems = items.map((item) => layItem(item, measure))
  const boxes = new Map(
    laidItems.map(({ key, x, y, width, height }): [string, Box] => [
      key,
      { x: x + width / 2, y: y + height / 2, width, height }
    ])
  )
  const arrows = groupRelationships(relationships).flatMap((arrow): LaidArrow[] => {
    const start = boxes.get(arrow.start)
    const end = boxes.get(arrow.end)
    if (!start || !end) return []
    const { label, ...drawn } = relationshipPath(start, end, arrow.isMutual)
    return [{ arrow, ...drawn, names: layNames(arrow, label, measure) }]
  })

  const frames: Frame[] = [...laidItems, ...arrows.flatMap(({ names }) => names)]
  const left = Math.min(...frames.map(({ x }) => x))
  const top = Math.min(...frames.map(({ y }) => y))
  const content = Math.max(...frames.map(({ x, width }) => x + width)) - left
  const inner = Math.max(content, MIN_WIDTH)
  const titleLines = wrapText(name, inner, (text) => measure(text, "title"))
  const worldLines = wrapText(world, inner, (text) => measure(text, "world"))
  const header =
    titleLines.length * MAP_FONTS.title.line + worldLines.length * MAP_FONTS.world.line + TITLE_GAP
  const bottom = Math.max(...frames.map(({ y, height }) => y + height))

  return {
    width: inner + 2 * MAP_SIZES.padding,
    height: bottom - top + header + 2 * MAP_SIZES.padding,
    origin: {
      x: MAP_SIZES.padding + (inner - content) / 2 - left,
      y: MAP_SIZES.padding + header - top
    },
    title: titleLines,
    world: worldLines,
    items: laidItems,
    arrows
  }
}
