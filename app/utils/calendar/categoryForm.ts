import { rpgColors, type RPGColor } from "@@/models/Color"
import {
  CATEGORY_MAX,
  calendarCategorySchema,
  categoryIssues,
  sortCategories,
  type Category,
  type CategoryIssue
} from "@@/models/Category"

/** An event category as the calendar forms edit it: an id once saved */
export interface FormCategory {
  id?: number
  name: string
  color: RPGColor
  hidden: boolean
}

/** Colour of a category stored without one */
const DEFAULT_COLOR: RPGColor = "black"

/** Stored categories as the forms edit them, sorted by name */
export function toFormCategories(categories: Category[]): FormCategory[] {
  return sortCategories(categories).map((category) => ({
    ...(category.id !== undefined ? { id: category.id } : {}),
    name: category.name,
    color: category.color ?? DEFAULT_COLOR,
    hidden: category.hidden ?? false
  }))
}

/** The forms' categories as the API takes them, in the forms' order, names trimmed */
export function toCategories(categories: FormCategory[]): Category[] {
  return categories.map((category) => ({
    ...(category.id !== undefined ? { id: category.id } : {}),
    name: category.name.trim(),
    color: category.color,
    hidden: category.hidden
  }))
}

/** Whether a category's own fields can be saved: a name of 1 to 64 characters, once trimmed */
export function isValidFormCategory(category: FormCategory): boolean {
  return calendarCategorySchema.safeParse(category).success
}

/** Names used twice (trimmed, ignoring case), pointing to the forms' categories */
export function formCategoryIssues(categories: FormCategory[]): CategoryIssue[] {
  return categoryIssues(categories)
}

/** Whether the categories can be saved together */
export function areValidFormCategories(categories: FormCategory[]): boolean {
  return (
    categories.length <= CATEGORY_MAX &&
    categories.every(isValidFormCategory) &&
    !formCategoryIssues(categories).length
  )
}

/** Stored categories the forms no longer have: saving deletes them */
export function deletedCategories(stored: Category[], categories: FormCategory[]): Category[] {
  const kept = new Set(categories.map((category) => category.id))
  return stored.filter((category) => category.id !== undefined && !kept.has(category.id))
}

/** A colour for a new category: the first one no category has yet, else the default one */
export function newCategoryColor(categories: FormCategory[]): RPGColor {
  const used = new Set(categories.map((category) => category.color))
  return rpgColors.find((color) => !used.has(color)) ?? DEFAULT_COLOR
}
