import type { RPGColor } from "@@/models/Color"
import type { MapItem, MapRelationship } from "@@/models/RelationshipMaps"
import type { Relationship, RelationshipTarget } from "@@/models/Relationships"
import type { Point } from "~/utils/character/relationshipPath"

export interface RelationshipArrow {
  start: string
  end: string
  names: Pick<Relationship, "id" | "name" | "hidden" | "color">[]
  color: RPGColor | null
  isHidden: boolean
  isMutual: boolean
}

export function itemKey({ type, id }: Pick<RelationshipTarget, "type" | "id">): string {
  return `${type}-${id}`
}

function sharedColor(names: RelationshipArrow["names"]): RPGColor | null {
  const color = names[0]?.color ?? null
  return names.every((name) => (name.color ?? null) === color) ? color : null
}

export function inkOf(color: RPGColor | null | undefined): string {
  return `var(--event-${color ?? "none"}-foreground)`
}

export function arrowWidth({ color }: Pick<RelationshipArrow, "color">): number {
  return color ? 2 : 1.5
}

export function groupRelationships(relationships: MapRelationship[]): RelationshipArrow[] {
  const arrows = new Map<string, Omit<RelationshipArrow, "color">>()
  for (const { id, name, hidden, color, sourceId, target } of relationships) {
    const source = itemKey({ type: "character", id: sourceId })
    const [start, end] =
      target.type === "character" ? [itemKey(target), source] : [source, itemKey(target)]
    const key = `${start}>${end}`
    const arrow = arrows.get(key) ?? { start, end, names: [], isHidden: true, isMutual: false }
    arrow.names.push({ id, name, hidden, color })
    arrow.isHidden &&= hidden
    arrows.set(key, arrow)
  }
  return [...arrows.values()].map((arrow) => ({
    ...arrow,
    color: sharedColor(arrow.names),
    isMutual: arrows.has(`${arrow.end}>${arrow.start}`)
  }))
}

export function toSourceAndTarget({
  start,
  end
}: {
  start: RelationshipTarget
  end: RelationshipTarget
}): { source: RelationshipTarget; target: RelationshipTarget } {
  return end.type === "character" ? { source: end, target: start } : { source: start, target: end }
}

export function toMapRelationship(
  sourceId: number,
  { id, name, hidden, color, target }: Relationship
): MapRelationship {
  return { id, name, hidden, color, sourceId, target: { type: target.type, id: target.id } }
}

export function relationshipsOf(
  sourceId: number,
  items: MapItem[],
  relationships: MapRelationship[]
): Relationship[] {
  const targets = new Map(items.map(({ target }) => [itemKey(target), target]))
  return relationships.flatMap((relationship) => {
    const target = targets.get(itemKey(relationship.target))
    if (relationship.sourceId !== sourceId || !target) return []
    const { id, name, hidden, color } = relationship
    return [{ id, name, hidden, color, target }]
  })
}

export function replaceRelationships(
  relationships: MapRelationship[],
  removed: Relationship[],
  added: MapRelationship[]
): MapRelationship[] {
  const ids = new Set([...removed, ...added].map(({ id }) => id))
  return [...relationships.filter(({ id }) => !ids.has(id)), ...added].sort((a, b) => a.id - b.id)
}

export interface MapSecrets {
  characters: number
  categories: number
  events: number
  lostEvents: number
  relationships: number
}

function secretKind({ type, event }: RelationshipTarget): keyof MapSecrets {
  if (type === "character") return "characters"
  if (type === "category") return "categories"
  return event?.isOrphaned ? "lostEvents" : "events"
}

export function mapForVisitors(
  items: MapItem[],
  relationships: MapRelationship[]
): { items: MapItem[]; relationships: MapRelationship[]; secrets: MapSecrets } {
  const secrets = { characters: 0, categories: 0, events: 0, lostEvents: 0, relationships: 0 }
  for (const { target } of items) if (target.isPrivate) secrets[secretKind(target)]++
  for (const { hidden } of relationships) if (hidden) secrets.relationships++

  const seen = items.filter(({ target }) => !target.isPrivate)
  const keys = new Set(seen.map(({ target }) => itemKey(target)))
  return {
    items: seen,
    relationships: relationships.filter(
      ({ hidden, sourceId, target }) =>
        !hidden &&
        keys.has(itemKey({ type: "character", id: sourceId })) &&
        keys.has(itemKey(target))
    ),
    secrets
  }
}

const COLUMNS = 4
const COLUMN_WIDTH = 320
const ROW_HEIGHT = 220

export function placeNew(items: Pick<MapItem, "x" | "y">[], count: number): Point[] {
  const left = items.length ? Math.min(...items.map(({ x }) => x)) : 0
  const top = items.length ? Math.max(...items.map(({ y }) => y)) + ROW_HEIGHT : 0
  return Array.from({ length: count }, (_, index) => ({
    x: left + (index % COLUMNS) * COLUMN_WIDTH,
    y: top + Math.floor(index / COLUMNS) * ROW_HEIGHT
  }))
}
