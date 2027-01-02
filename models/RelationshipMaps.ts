import { z } from "zod"
import type { RPGColor } from "./Color"
import { RELATIONSHIP_TARGETS, type RelationshipTarget } from "./Relationships"
import type { World } from "./World"

export const MAPS_MAX = 50
export const MAP_NAME_MAX = 80
export const MAP_ITEMS_MAX = 200
export const MAP_REACH = 100_000

export interface MapItem {
  target: RelationshipTarget
  x: number
  y: number
}

export interface MapRelationship {
  id: number
  name: string
  hidden: boolean
  color?: RPGColor | null
  sourceId: number
  target: Pick<RelationshipTarget, "type" | "id">
}

export interface RelationshipMap {
  id: number
  shortId: string
  name: string
  hidden: boolean
  itemNb?: number
  world?: World
  items?: MapItem[]
  relationships?: MapRelationship[]
}

export const relationshipMapSchema = z.object({
  name: z.string().trim().min(1).max(MAP_NAME_MAX),
  hidden: z.boolean()
})
export type RelationshipMapRequest = z.infer<typeof relationshipMapSchema>

export const postRelationshipMapSchema = relationshipMapSchema.extend({
  worldId: z.number().int().positive()
})

const place = z.number().min(-MAP_REACH).max(MAP_REACH)

export const mapItemsSchema = z.object({
  items: z
    .array(
      z.object({
        target: z.object({
          type: z.enum(RELATIONSHIP_TARGETS),
          id: z.number().int().positive()
        }),
        x: place,
        y: place
      })
    )
    .max(MAP_ITEMS_MAX)
    .refine(
      (items) =>
        new Set(items.map(({ target }) => `${target.type}-${target.id}`)).size === items.length
    )
})
export type MapItemsRequest = z.infer<typeof mapItemsSchema>
