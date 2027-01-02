import type { SupabaseClient } from "@supabase/supabase-js"
import {
  MAPS_MAX,
  type MapItem,
  type MapItemsRequest,
  type MapRelationship,
  type RelationshipMap
} from "@@/models/RelationshipMaps"
import type { World } from "@@/models/World"

export const MAP_FIELDS = `
  id,
  shortId:short_id,
  name,
  hidden
`

const MAP_PAGE_FIELDS = `
  ${MAP_FIELDS},
  world:worlds (${PAGE_WORLD_FIELDS}),
  items:relationship_map_items (
    x,
    y,
    character:characters (${TARGET_CHARACTER_FIELDS}),
    category:character_categories (${TARGET_CATEGORY_FIELDS}),
    event:calendar_events (${TARGET_EVENT_FIELDS})
  )
`

const MAP_RELATIONSHIP_FIELDS = `
  id,
  name,
  hidden,
  color,
  sourceId:character_id,
  characterId:target_character_id,
  categoryId:target_category_id,
  eventId:target_event_id
`

type StoredMap = Pick<RelationshipMap, "id" | "shortId" | "name" | "hidden">

interface StoredMapPage extends StoredMap {
  world: World
  items: (StoredTargets & Pick<MapItem, "x" | "y">)[]
}

interface StoredMapRelationship extends Omit<MapRelationship, "target"> {
  characterId: number | null
  categoryId: number | null
  eventId: number | null
}

function toMapItems(stored: StoredMapPage["items"], writers: DateWriters): MapItem[] {
  return stored.flatMap(({ x, y, ...targets }) => {
    const target = toSentTarget(targets, writers)
    return target ? [{ target, x, y }] : []
  })
}

function toTarget({
  characterId,
  categoryId,
  eventId
}: Pick<
  StoredMapRelationship,
  "characterId" | "categoryId" | "eventId"
>): MapRelationship["target"] {
  if (characterId) return { type: "character", id: characterId }
  return categoryId ? { type: "category", id: categoryId } : { type: "event", id: eventId! }
}

function toMapRelationship({
  characterId,
  categoryId,
  eventId,
  ...relationship
}: StoredMapRelationship): MapRelationship {
  return { ...relationship, target: toTarget({ characterId, categoryId, eventId }) }
}

async function readMapRelationships(
  client: SupabaseClient,
  items: MapItem[]
): Promise<MapRelationship[]> {
  const characterIds = items.flatMap(({ target }) => (target.type === "character" ? target.id : []))
  if (!characterIds.length) return []

  const stored = await allRows<StoredMapRelationship>((from, to) =>
    client
      .from("character_relationships")
      .select(MAP_RELATIONSHIP_FIELDS, { count: "exact" })
      .in("character_id", characterIds)
      .order("id")
      .range(from, to)
      .overrideTypes<StoredMapRelationship[], { merge: false }>()
  )
  const onMap = new Set(items.map(({ target }) => `${target.type}-${target.id}`))
  return stored
    .map(toMapRelationship)
    .filter(({ target }) => onMap.has(`${target.type}-${target.id}`))
}

export async function readMap(
  client: SupabaseClient,
  column: "id" | "short_id",
  value: number | string
): Promise<RelationshipMap | null> {
  const { data, error } = await client
    .from("relationship_maps")
    .select(MAP_PAGE_FIELDS)
    .eq(column, value)
    .order("id", { referencedTable: "items" })
    .maybeSingle<StoredMapPage>()
  if (error) throw unknownError()
  if (!data) return null

  const items = toMapItems(data.items, await readEventDateWriters(client, data.items))
  return { ...data, items, relationships: await readMapRelationships(client, items) }
}

export async function readWorldMaps(
  client: SupabaseClient,
  worldId: number
): Promise<RelationshipMap[]> {
  const { data, error } = await client
    .from("relationship_maps")
    .select(`${MAP_FIELDS}, items:relationship_map_items (count)`)
    .eq("world_id", worldId)
    .order("id")
    .overrideTypes<(StoredMap & { items: { count: number }[] })[], { merge: false }>()
  if (error) throw unknownError()

  return sortMaps(data.map(({ items, ...map }) => ({ ...map, itemNb: items[0]?.count ?? 0 })))
}

export function toStoredMapItems({ items }: MapItemsRequest) {
  return items.map(({ target, x, y }) => ({ [`${target.type}Id`]: target.id, x, y }))
}

export function mapWriteError(error: { message: string }) {
  if (error.message !== "too_many_rows") return unknownError()
  const message = `Un monde a ${MAPS_MAX} cartes au plus.`
  return validationError([{ path: [], code: "too_many_rows", message }], message)
}

export function mapItemsError(error: { message: string }) {
  if (error.message !== "map_not_found") return unknownError()
  const message = "Cette carte n'existe pas ou ne vous appartient pas."
  return validationError([{ path: ["id"], code: "map_not_found", message }], message)
}
