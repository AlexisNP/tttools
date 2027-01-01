import { z } from "zod"
import { CALENDAR_NAME_MAX } from "./CalendarConfig"
import { MONTHS_MAX, MONTH_NAME_MAX } from "./CalendarMonth"
import { CATEGORY_MAX, addCategoryIssues, calendarCategorySchema } from "./Category"
import {
  CHARACTERS_MAX,
  CHARACTER_CATEGORIES_MAX,
  CHARACTER_SECTIONS_MAX,
  characterIssues,
  characterSchema,
  characterSectionSchema,
  type Character
} from "./Characters"
import { RELATIONSHIPS_MAX, relationshipSchema } from "./Relationships"

export const CHARACTERS_EXPORT_FORMAT = "leim-tools/characters"
export const CHARACTERS_EXPORT_VERSION = 1
export const CHARACTERS_FILE_MAX = 10 * 1024 * 1024
export const CHARACTERS_ARCHIVE_MAX = 200 * 1024 * 1024

const placeSchema = z.number().int().min(0)
const categorySchema = calendarCategorySchema.omit({ id: true })
const categoriesSchema = z.array(categorySchema).max(CATEGORY_MAX)

const hasOneTarget = (targets: object) =>
  Object.values(targets).filter((target) => target !== undefined).length === 1
const ONE_TARGET = { message: "A relationship has exactly one target" }

const { name, pronouns, description, hidden, birth, death, wiki } = characterSchema.shape

const exportedCharacterSchema = z.object({
  name,
  pronouns: pronouns.default(null),
  description: description.default(null),
  hidden,
  calendar: placeSchema.nullable().default(null),
  birth: birth.default(null),
  death: death.default(null),
  hiddenBirth: z.boolean().default(false),
  hiddenDeath: z.boolean().default(false),
  wiki: wiki.default(null),
  portrait: z
    .string()
    .regex(/^portraits\/\d+\.(webp|jpg|png)$/)
    .nullable()
    .default(null),
  categories: z
    .array(z.object({ category: placeSchema, secret: z.boolean().default(false) }))
    .max(CHARACTER_CATEGORIES_MAX)
    .default([]),
  sections: z.array(characterSectionSchema).max(CHARACTER_SECTIONS_MAX).default([]),
  relationships: z
    .array(
      relationshipSchema
        .omit({ target: true })
        .extend({ character: placeSchema.optional(), category: placeSchema.optional() })
        .refine(({ character, category }) => hasOneTarget({ character, category }), ONE_TARGET)
    )
    .max(RELATIONSHIPS_MAX)
    .default([])
})

export interface CharacterImportIssue {
  code: "unknown_place" | "self_relationship" | "same_category" | "death_before_birth"
  character: number
  field: "calendar" | "categories" | "relationships" | "death"
  item?: number
}

interface ImportedCharacters {
  calendars?: unknown[]
  categories: unknown[]
  characters: (Pick<Character, "birth" | "death"> & {
    calendar?: number | null
    categories: { category: number }[]
    relationships: { character?: number; category?: number }[]
  })[]
}

export function characterImportIssues({
  calendars = [],
  categories,
  characters
}: ImportedCharacters): CharacterImportIssue[] {
  return characters.flatMap((sent, character) => {
    const issues: CharacterImportIssue[] = characterIssues(sent).map(({ code, field }) => ({
      code,
      character,
      field
    }))

    if (sent.calendar != null && !(sent.calendar in calendars)) {
      issues.push({ code: "unknown_place", character, field: "calendar" })
    }

    const seen = new Set<number>()
    sent.categories.forEach(({ category }, item) => {
      if (!(category in categories)) {
        issues.push({ code: "unknown_place", character, field: "categories", item })
      } else if (seen.has(category)) {
        issues.push({ code: "same_category", character, field: "categories", item })
      }
      seen.add(category)
    })

    sent.relationships.forEach((target, item) => {
      if (target.character === character) {
        issues.push({ code: "self_relationship", character, field: "relationships", item })
      } else if (
        (target.character !== undefined && !(target.character in characters)) ||
        (target.category !== undefined && !(target.category in categories))
      ) {
        issues.push({ code: "unknown_place", character, field: "relationships", item })
      }
    })

    return issues
  })
}

const ISSUE_MESSAGES: Record<CharacterImportIssue["code"], string> = {
  unknown_place: "It points to something that is not in the list",
  self_relationship: "A character has a relationship with themselves",
  same_category: "A character has the same category twice",
  death_before_birth: "A character dies before being born"
}

function addCharacterImportIssues(sent: ImportedCharacters, context: z.RefinementCtx) {
  for (const { code, character, field, item } of characterImportIssues(sent)) {
    context.addIssue({
      code: "custom",
      message: ISSUE_MESSAGES[code],
      path: ["characters", character, field, ...(item === undefined ? [] : [item])]
    })
  }
}

export const charactersExportSchema = z
  .object({
    format: z.literal(CHARACTERS_EXPORT_FORMAT),
    version: z.number().int().min(1).max(CHARACTERS_EXPORT_VERSION),
    exportedAt: z.string().optional(),
    calendars: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(CALENDAR_NAME_MAX),
          months: z.array(z.string().max(MONTH_NAME_MAX)).max(MONTHS_MAX)
        })
      )
      .max(CHARACTERS_MAX),
    categories: categoriesSchema,
    characters: z.array(exportedCharacterSchema).min(1).max(CHARACTERS_MAX)
  })
  .superRefine((file, context) => {
    addCategoryIssues(file.categories, context)
    addCharacterImportIssues(file, context)
  })
export type CharactersExport = z.input<typeof charactersExportSchema>
export type ReadCharactersExport = z.output<typeof charactersExportSchema>

export const importCharactersSchema = z
  .object({
    categories: categoriesSchema,
    characters: z
      .array(
        characterSchema.omit({ categoryIds: true, secretCategoryIds: true }).extend({
          categories: z
            .array(z.object({ category: placeSchema, secret: z.boolean() }))
            .max(CHARACTER_CATEGORIES_MAX),
          sections: z.array(characterSectionSchema).max(CHARACTER_SECTIONS_MAX),
          relationships: z
            .array(
              relationshipSchema
                .omit({ target: true })
                .extend({
                  character: placeSchema.optional(),
                  characterId: z.number().int().positive().optional(),
                  category: placeSchema.optional()
                })
                .refine(
                  ({ character, characterId, category }) =>
                    hasOneTarget({ character, characterId, category }),
                  ONE_TARGET
                )
            )
            .max(RELATIONSHIPS_MAX)
        })
      )
      .min(1)
      .max(CHARACTERS_MAX)
  })
  .superRefine((body, context) => {
    addCategoryIssues(body.categories, context)
    addCharacterImportIssues(body, context)
  })
export type ImportCharactersRequest = z.output<typeof importCharactersSchema>
