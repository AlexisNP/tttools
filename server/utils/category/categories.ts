import type { z } from "zod"
import type { calendarCategorySchema } from "@@/models/Category"

/** Columns of a category as the app reads it (`Category`), for Supabase selects */
export const CATEGORY_FIELDS = `
  id,
  name,
  color,
  hidden
`

/** A category as sent with its list: an id for an existing category */
export type CategoryInput = z.infer<typeof calendarCategorySchema>

export const SAME_CATEGORY_NAME: Record<string, RequestIssue> = {
  same_category_name: {
    path: ["categories"],
    code: "same_name",
    message: "Deux catégories ont le même nom."
  }
}

export function toCategoryRows(categories: CategoryInput[]) {
  return categories.map((category) => ({
    id: category.id ?? null,
    name: category.name,
    color: category.color,
    hidden: category.hidden
  }))
}
