import { z } from "zod"
import { rpgColorSchema, type RPGColor } from "./Color"

/**
 * An event category of a calendar. A hidden category is the GM's own: viewers see neither the
 * category nor its events, which are private like hidden events (see `isPrivateEvent`).
 */
export interface Category {
  id?: number
  name: string
  color?: RPGColor
  /** Whether viewers see neither the category nor its events; missing in older data: false */
  hidden?: boolean
}

export interface LinkedCategory extends Category {
  secret?: boolean
}

export const CATEGORY_MAX = 50
export const CATEGORY_NAME_MAX = 64

/**
 * A category as sent with its calendar: one with an id is kept (and updated), one without is
 * added, and the calendar's other categories are deleted
 */
export const calendarCategorySchema = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().trim().min(1).max(CATEGORY_NAME_MAX),
  // Older rows may have no colour
  color: rpgColorSchema.nullish().transform((color) => color ?? "black"),
  hidden: z.boolean().default(false)
})

export const categoryIdsSchema = z
  .array(z.number().int().positive())
  .refine((ids) => new Set(ids).size === ids.length, { message: "A category is sent twice" })

export interface CategoryIssue {
  code: "same_name" | "same_id"
  /** Index of the category, in the list as given */
  category: number
  field: "name" | "id"
}

/** A category name as compared: trimmed, ignoring case */
export function categoryNameKey(name: string): string {
  return name.trim().toLocaleLowerCase()
}

/**
 * What keeps categories from being saved together: two with the same name (trimmed, ignoring
 * case), or two with the same id. Each category after the first of a pair gets the issue.
 */
export function categoryIssues(categories: Pick<Category, "id" | "name">[]): CategoryIssue[] {
  const issues: CategoryIssue[] = []
  const names = new Set<string>()
  const ids = new Set<number>()

  categories.forEach((category, index) => {
    const name = categoryNameKey(category.name)
    if (name && names.has(name)) issues.push({ code: "same_name", category: index, field: "name" })
    names.add(name)

    if (category.id === undefined) return
    if (ids.has(category.id)) issues.push({ code: "same_id", category: index, field: "id" })
    ids.add(category.id)
  })

  return issues
}

const CATEGORY_ISSUE_MESSAGES: Record<CategoryIssue["code"], string> = {
  same_name: "Two categories have the same name",
  same_id: "A category is sent twice"
}

export function addCategoryIssues(
  categories: Pick<Category, "id" | "name">[],
  context: z.RefinementCtx
) {
  for (const issue of categoryIssues(categories)) {
    context.addIssue({
      code: "custom",
      message: CATEGORY_ISSUE_MESSAGES[issue.code],
      path: ["categories", issue.category, issue.field]
    })
  }
}

/** Categories sorted by name, ignoring case and accents */
export function sortCategories<T extends Pick<Category, "name">>(categories: T[]): T[] {
  return categories.toSorted((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  )
}

export function isSecretCategory({ secret }: LinkedCategory): boolean {
  return !!secret
}

export function shownPrivateCategories(categories: LinkedCategory[]): LinkedCategory[] {
  return categories.filter(({ hidden, secret }) => hidden && !secret)
}

export function hasPrivateCategory(categories: LinkedCategory[]): boolean {
  return shownPrivateCategories(categories).length > 0
}

interface CategorisedEvent {
  category?: LinkedCategory | null
  secondaryCategories?: LinkedCategory[]
}

export function eventCategories({
  category,
  secondaryCategories = []
}: CategorisedEvent): LinkedCategory[] {
  return category ? [category, ...secondaryCategories] : secondaryCategories
}

export function onlySecretCategoryKeys(events: CategorisedEvent[]): Set<string> {
  const linked = events.flatMap(eventCategories)
  const shown = new Set(
    linked
      .filter((category) => !isSecretCategory(category))
      .map(({ name }) => categoryNameKey(name))
  )
  return new Set(linked.map(({ name }) => categoryNameKey(name)).filter((key) => !shown.has(key)))
}

export function isPrivateEvent(event: CategorisedEvent & { hidden?: boolean }): boolean {
  return !!event.hidden || hasPrivateCategory(eventCategories(event))
}
