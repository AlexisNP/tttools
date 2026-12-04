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

/** Categories sorted by name, ignoring case and accents */
export function sortCategories<T extends Pick<Category, "name">>(categories: T[]): T[] {
  return categories.toSorted((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  )
}

/** Whether viewers cannot see an event: it is hidden, or its category is */
export function isPrivateEvent(event: { hidden?: boolean; category?: Category | null }): boolean {
  return !!event.hidden || !!event.category?.hidden
}

/**
 * Body of the category endpoints (/api/calendars/categories), until categories are only sent
 * with their calendar
 */
export const categorySchema = z.object({
  category: z.object({
    name: z.string(),
    color: z.string().default("black")
  }),
  calendarId: z.coerce.number().int().positive()
})
