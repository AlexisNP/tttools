import { z } from "zod"
import type { Calendar } from "./CalendarConfig"
import { rpgColorSchema, type RPGColor } from "./Color"
import type { ContentState } from "./Entity"
import { imageIssues, type ImageFile } from "./Image"
import type { Moderation } from "./Moderation"

export const WORLD_SCENES = ["pines", "moon", "stones", "tide", "dunes", "camp", "town"] as const

export type WorldScene = (typeof WORLD_SCENES)[number]

export interface World {
  id?: number
  name: string
  description?: string
  color?: RPGColor
  /** Path of the banner image in the `world-banners` bucket, `<world id>/<uuid>.<ext>`; null without a banner */
  bannerPath?: string | null
  scene?: WorldScene
  calendars?: Calendar[]
  characterNb?: Array<{ count: number }>
  gmId?: string
  authorName?: string | null
  state?: ContentState
  moderation?: Moderation | null
  createdAt?: string
  updatedAt?: string
}

export const WORLD_NAME_MAX = 120
export const WORLD_DESCRIPTION_MAX = 5_000

/** The Supabase Storage bucket holding the banners, one folder per world (named by its id) */
export const WORLD_BANNER_BUCKET = "world-banners"

/**
 * The largest banner stored, in bytes. Banners are shrunk in the browser before they are sent,
 * so this only stops images the shrinking could not make small enough; the bucket has the same
 * limit.
 */
export const WORLD_BANNER_MAX_BYTES = 3 * 1024 * 1024

/** The longest side of a banner, in pixels: wide enough for a full-width page header */
export const WORLD_BANNER_MAX_SIDE = 1920

export function worldBannerIssues(file: ImageFile) {
  return imageIssues(file, "banner", WORLD_BANNER_MAX_BYTES)
}

/**
 * A world as created or updated. The banner is not part of it: only the banner routes
 * (`/api/worlds/[id]/banner`) set it, once the file is stored, so a `bannerPath` sent here is
 * dropped.
 */
export const postWorldSchema = z.object({
  name: z.string().max(WORLD_NAME_MAX),
  description: z.string().max(WORLD_DESCRIPTION_MAX).optional().nullable(),
  color: rpgColorSchema.default("white"),
  scene: z.enum(WORLD_SCENES).optional(),
  gmId: z.string().optional().nullable(),
  state: z.string().optional().nullable().default("draft")
})

export const mainCalendarSchema = z.object({ calendarId: z.number().int().positive() })
