import { z } from "zod"
import type { Calendar } from "./CalendarConfig"
import { eventWikiSchema } from "./CalendarEvent"
import type { Category } from "./Category"
import { dateSchema, type RPGDate } from "./Date"
import type { Moderation } from "./Moderation"
import type { World } from "./World"

export const CHARACTER_NAME_MAX = 120
export const CHARACTER_SUMMARY_MAX = 160
export const CHARACTER_SECTIONS_MAX = 20
export const SECTION_TITLE_MAX = 120
export const SECTION_CONTENT_MAX = 20_000

export const NO_MONTH = -1

export const CHARACTER_PORTRAIT_BUCKET = "character-portraits"
export const CHARACTER_PORTRAIT_MAX_BYTES = 1024 * 1024
export const CHARACTER_PORTRAIT_MAX_SIDE = 800
export const CHARACTER_PORTRAIT_TYPES = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png"
} as const
export type CharacterPortraitType = keyof typeof CHARACTER_PORTRAIT_TYPES

export interface CharacterSection {
  id: number
  title: string
  content: string
  hidden: boolean
}

export interface Character {
  id: number
  shortId: string
  name: string
  description?: string | null
  hidden: boolean
  calendarId?: number | null
  calendar?: Calendar | null
  birth?: RPGDate | null
  death?: RPGDate | null
  hiddenBirth?: boolean
  hiddenDeath?: boolean
  wiki?: string | null
  portraitPath?: string | null
  worldId?: number
  world?: World
  sections?: CharacterSection[]
  category?: Category
  secondaryCategories?: Category[]
  moderation?: Moderation | null
  createdAt?: string
  updatedAt?: string | null
}

export type CalendarCharacter = Pick<
  Character,
  | "id"
  | "shortId"
  | "name"
  | "description"
  | "hidden"
  | "birth"
  | "death"
  | "hiddenBirth"
  | "hiddenDeath"
  | "portraitPath"
  | "moderation"
>

export const characterSchema = z.object({
  name: z.string().trim().min(1).max(CHARACTER_NAME_MAX),
  description: z.string().trim().max(CHARACTER_SUMMARY_MAX).nullable(),
  hidden: z.boolean(),
  calendarId: z.number().int().positive().nullable(),
  birth: dateSchema.nullable(),
  death: dateSchema.nullable(),
  hiddenBirth: z.boolean(),
  hiddenDeath: z.boolean(),
  wiki: eventWikiSchema.nullable()
})
export type CharacterRequest = z.infer<typeof characterSchema>

export const postCharacterSchema = characterSchema.extend({
  worldId: z.number().int().positive()
})

export const characterSectionSchema = z.object({
  title: z.string().trim().min(1).max(SECTION_TITLE_MAX),
  content: z.string().max(SECTION_CONTENT_MAX),
  hidden: z.boolean()
})
export type CharacterSectionRequest = z.infer<typeof characterSectionSchema>

export const characterSectionPatchSchema = characterSectionSchema
  .partial()
  .refine((change) => Object.keys(change).length > 0)

export const characterSectionOrderSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1).max(CHARACTER_SECTIONS_MAX)
})

export interface CharacterIssue {
  code: "death_before_birth"
  field: "death"
}

export function isYearOnly(date: RPGDate): boolean {
  return Number(date.month) === NO_MONTH
}

export function characterIssues({
  birth,
  death
}: Pick<Character, "birth" | "death">): CharacterIssue[] {
  if (!birth || !death) return []
  const yearsOnly = isYearOnly(birth) || isYearOnly(death)
  const gap =
    death.year - birth.year || (yearsOnly ? 0 : death.month - birth.month || death.day - birth.day)
  return gap < 0 ? [{ code: "death_before_birth", field: "death" }] : []
}

export interface CharacterPortraitIssue {
  code: "missing" | "wrong_type" | "too_large"
  field: "portrait"
}

export function isCharacterPortraitType(type: string): type is CharacterPortraitType {
  return Object.hasOwn(CHARACTER_PORTRAIT_TYPES, type)
}

export function characterPortraitIssues(
  file: { type: string; size: number } | null | undefined
): CharacterPortraitIssue[] {
  if (!file || file.size === 0) return [{ code: "missing", field: "portrait" }]

  const issues: CharacterPortraitIssue[] = []
  if (!isCharacterPortraitType(file.type)) issues.push({ code: "wrong_type", field: "portrait" })
  if (file.size > CHARACTER_PORTRAIT_MAX_BYTES) {
    issues.push({ code: "too_large", field: "portrait" })
  }
  return issues
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function isCharacter(object: any): object is Character {
  return "birth" in object
}
