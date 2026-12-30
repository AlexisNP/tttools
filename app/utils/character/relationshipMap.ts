import type { MapItem, MapRelationship } from "@@/models/RelationshipMaps"
import type { Relationship, RelationshipTarget } from "@@/models/Relationships"
import type { Point } from "~/utils/character/relationshipPath"

export interface RelationshipArrow {
  start: string
  end: string
  names: Pick<Relationship, "id" | "name" | "hidden">[]
  isHidden: boolean
  isMutual: boolean
}

export function itemKey({ type, id }: Pick<RelationshipTarget, "type" | "id">): string {
  return `${type}-${id}`
}

export function groupRelationships(relationships: MapRelationship[]): RelationshipArrow[] {
  const arrows = new Map<string, RelationshipArrow>()
  for (const { id, name, hidden, sourceId, target } of relationships) {
    const source = itemKey({ type: "character", id: sourceId })
    const [start, end] =
      target.type === "category" ? [source, itemKey(target)] : [itemKey(target), source]
    const key = `${start}>${end}`
    const arrow = arrows.get(key) ?? { start, end, names: [], isHidden: true, isMutual: false }
    arrow.names.push({ id, name, hidden })
    arrow.isHidden &&= hidden
    arrows.set(key, arrow)
  }
  return [...arrows.values()].map((arrow) => ({
    ...arrow,
    isMutual: arrows.has(`${arrow.end}>${arrow.start}`)
  }))
}

const COLUMNS = 5
const COLUMN_WIDTH = 200
const ROW_HEIGHT = 160

export function placeNew(items: Pick<MapItem, "x" | "y">[], count: number): Point[] {
  const left = items.length ? Math.min(...items.map(({ x }) => x)) : 0
  const top = items.length ? Math.max(...items.map(({ y }) => y)) + ROW_HEIGHT : 0
  return Array.from({ length: count }, (_, index) => ({
    x: left + (index % COLUMNS) * COLUMN_WIDTH,
    y: top + Math.floor(index / COLUMNS) * ROW_HEIGHT
  }))
}
