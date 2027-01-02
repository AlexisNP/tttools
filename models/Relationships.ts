import { z } from "zod"
import { rpgColorSchema, type RPGColor } from "./Color"
import type { RPGDate } from "./Date"

export const RELATIONSHIPS_MAX = 50
export const RELATIONSHIP_NAME_MAX = 80

export const RELATIONSHIP_TARGETS = ["character", "category", "event"] as const

export interface TargetEvent {
  date: RPGDate
  writtenDate: string
  repeats: boolean
  isOrphaned: boolean
  calendar: { id: number; shortId: string; name: string }
}

export interface RelationshipTarget {
  type: (typeof RELATIONSHIP_TARGETS)[number]
  id: number
  name: string
  isPrivate: boolean
  shortId?: string
  portraitPath?: string | null
  color?: RPGColor
  event?: TargetEvent
}

export interface EventSearchPage {
  data: RelationshipTarget[]
  hasMore: boolean
  hasSeveralCalendars: boolean
}

export interface Relationship {
  id: number
  name: string
  hidden: boolean
  color?: RPGColor | null
  target: RelationshipTarget
}

export const relationshipSchema = z.object({
  target: z.object({
    type: z.enum(RELATIONSHIP_TARGETS),
    id: z.number().int().positive()
  }),
  name: z.string().trim().min(1).max(RELATIONSHIP_NAME_MAX),
  hidden: z.boolean(),
  color: rpgColorSchema.nullable().optional()
})
export type RelationshipRequest = z.infer<typeof relationshipSchema>

export const relationshipPatchSchema = relationshipSchema
  .partial()
  .refine((change) => Object.keys(change).length > 0)
