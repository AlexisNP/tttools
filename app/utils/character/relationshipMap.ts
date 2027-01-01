import type { MapItem, MapRelationship } from "@@/models/RelationshipMaps"
import type { Relationship, RelationshipTarget } from "@@/models/Relationships"
import { sortTargets } from "~/utils/character/relationshipForm"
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
      target.type === "character" ? [itemKey(target), source] : [source, itemKey(target)]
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
  { id, name, hidden, target }: Relationship
): MapRelationship {
  return { id, name, hidden, sourceId, target: { type: target.type, id: target.id } }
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
    const { id, name, hidden } = relationship
    return [{ id, name, hidden, target }]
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

export interface ListedItem {
  target: RelationshipTarget
  links: { target: RelationshipTarget; names: RelationshipArrow["names"] }[]
}

export function listRelationships(
  items: MapItem[],
  relationships: MapRelationship[],
  locale?: string
): ListedItem[] {
  const targets = new Map(items.map(({ target }) => [itemKey(target), target]))
  const links = new Map<string, ListedItem["links"]>()
  for (const { start, end, names } of groupRelationships(relationships)) {
    const [from, to] = [targets.get(start), targets.get(end)]
    if (!from || !to) continue
    const { source, target } = toSourceAndTarget({ start: from, end: to })
    const key = itemKey(source)
    links.set(key, [...(links.get(key) ?? []), { target, names }])
  }
  const listed = sortTargets([...targets.values()], locale).map((target) => ({
    target,
    links: links.get(itemKey(target)) ?? []
  }))
  return [
    ...listed.filter(({ links }) => links.length),
    ...listed.filter(({ links }) => !links.length)
  ]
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
