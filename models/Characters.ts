import { z } from "zod"
import type { Calendar } from "./CalendarConfig"
import { eventWikiSchema } from "./CalendarEvent"
import {
  CATEGORY_MAX,
  calendarCategorySchema,
  categoryIssues,
  type Category,
  type CategoryIssue
} from "./Category"
import { dateSchema, type RPGDate } from "./Date"
import { imageIssues, type ImageFile } from "./Image"
import type { Moderation } from "./Moderation"
import type { World } from "./World"

export const CHARACTERS_MAX = 2000
export const CHARACTER_NAME_MAX = 120
export const CHARACTER_SUMMARY_MAX = 160
export const CHARACTER_PRONOUNS_MAX = 120
export const CHARACTER_CATEGORIES_MAX = 10
export const CHARACTER_SECTIONS_MAX = 20
export const SECTION_TITLE_MAX = 120
export const SECTION_CONTENT_MAX = 20_000

export const NO_MONTH = -1

export const CHARACTER_PORTRAIT_BUCKET = "character-portraits"
export const CHARACTER_PORTRAIT_MAX_BYTES = 1024 * 1024
export const CHARACTER_PORTRAIT_MAX_SIDE = 800

export interface CharacterSection {
  id: number
  title: string
  content: string
  hidden: boolean
}

export interface CharacterCategory extends Category {
  secret?: boolean
}

export interface Character {
  id: number
  shortId: string
  name: string
  pronouns?: string | null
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
  categories?: CharacterCategory[]
  moderation?: Moderation | null
  createdAt?: string
  updatedAt?: string | null
}

export type CalendarCharacter = Pick<
  Character,
  | "id"
  | "shortId"
  | "name"
  | "pronouns"
  | "description"
  | "hidden"
  | "birth"
  | "death"
  | "hiddenBirth"
  | "hiddenDeath"
  | "portraitPath"
  | "categories"
  | "moderation"
>

const categoryIdsSchema = z
  .array(z.number().int().positive())
  .refine((ids) => new Set(ids).size === ids.length, { message: "A category is sent twice" })

export const characterSchema = z.object({
  name: z.string().trim().min(1).max(CHARACTER_NAME_MAX),
  pronouns: z.string().trim().max(CHARACTER_PRONOUNS_MAX).nullable().optional(),
  description: z.string().trim().max(CHARACTER_SUMMARY_MAX).nullable(),
  categoryIds: categoryIdsSchema.max(CHARACTER_CATEGORIES_MAX).optional(),
  secretCategoryIds: categoryIdsSchema.max(CHARACTER_CATEGORIES_MAX).optional(),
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

const CATEGORY_ISSUE_MESSAGES: Record<CategoryIssue["code"], string> = {
  same_name: "Two categories have the same name",
  same_id: "A category is sent twice"
}

export const characterCategoriesSchema = z
  .object({ categories: z.array(calendarCategorySchema).max(CATEGORY_MAX) })
  .superRefine(({ categories }, context) => {
    for (const issue of categoryIssues(categories)) {
      context.addIssue({
        code: "custom",
        message: CATEGORY_ISSUE_MESSAGES[issue.code],
        path: ["categories", issue.category, issue.field]
      })
    }
  })

export const characterChangesSchema = z
  .strictObject({
    addCategoryIds: categoryIdsSchema.max(CHARACTER_CATEGORIES_MAX).optional(),
    removeCategoryIds: categoryIdsSchema.max(CATEGORY_MAX).optional(),
    hidden: z.boolean().optional()
  })
  .refine(
    ({ addCategoryIds, removeCategoryIds, hidden }) =>
      !!addCategoryIds?.length || !!removeCategoryIds?.length || hidden !== undefined,
    { message: "At least one field must change" }
  )
  .refine(
    ({ addCategoryIds, removeCategoryIds }) =>
      !addCategoryIds?.some((id) => removeCategoryIds?.includes(id)),
    { message: "A category is both added and removed", path: ["removeCategoryIds"] }
  )
export type CharacterChanges = z.infer<typeof characterChangesSchema>

export const patchCharactersSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1).max(CHARACTERS_MAX),
  changes: characterChangesSchema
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

export function isPrivateCharacter({
  hidden,
  categories
}: Pick<Character, "hidden" | "categories">): boolean {
  return hidden || !!categories?.some((category) => category.hidden)
}

export function isSecretCategory({ hidden, secret }: CharacterCategory): boolean {
  return !!secret && !hidden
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

export function characterPortraitIssues(file: ImageFile) {
  return imageIssues(file, "portrait", CHARACTER_PORTRAIT_MAX_BYTES)
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function isCharacter(object: any): object is Character {
  return "birth" in object
}
