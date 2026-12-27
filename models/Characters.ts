import { z } from "zod"
import { eventWikiSchema } from "./CalendarEvent"
import type { Category } from "./Category"
import { dateSchema, type RPGDate } from "./Date"

export const CHARACTER_NAME_MAX = 120
export const CHARACTER_SUMMARY_MAX = 160
export const CHARACTER_SECTIONS_MAX = 20
export const SECTION_TITLE_MAX = 120
export const SECTION_CONTENT_MAX = 20_000

export const NO_MONTH = -1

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
  birth?: RPGDate | null
  death?: RPGDate | null
  hiddenBirth?: boolean
  hiddenDeath?: boolean
  wiki?: string | null
  worldId?: number
  sections?: CharacterSection[]
  category?: Category
  secondaryCategories?: Category[]
  createdAt?: string
  updatedAt?: string | null
}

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

export const characterSectionSchema = z.object({
  title: z.string().trim().min(1).max(SECTION_TITLE_MAX),
  content: z.string().max(SECTION_CONTENT_MAX),
  hidden: z.boolean()
})
export type CharacterSectionRequest = z.infer<typeof characterSectionSchema>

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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function isCharacter(object: any): object is Character {
  return "birth" in object
}
