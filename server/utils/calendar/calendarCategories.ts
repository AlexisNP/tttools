import type { SupabaseClient } from "@supabase/supabase-js"
import type { z } from "zod"
import type { calendarCategorySchema } from "@@/models/Category"

/** Columns of an event category as the app reads it (`Category`), for Supabase selects */
export const CATEGORY_FIELDS = `
  id,
  name,
  color,
  hidden
`

/** A category as sent with its calendar: an id for an existing category */
export type CategoryInput = z.infer<typeof calendarCategorySchema>

/** Database errors of update_calendar_categories, as request issues */
const CATEGORY_ERRORS: Record<string, RequestIssue> = {
  same_category_name: {
    path: ["categories"],
    code: "same_name",
    message: "Deux catégories ont le même nom."
  },
  unknown_category: {
    path: ["categories"],
    code: "unknown_category",
    message: "Une catégorie n'appartient pas à ce calendrier, ou apparaît deux fois."
  },
  too_many_categories: {
    path: ["categories"],
    code: "too_many_categories",
    message: "Un calendrier a au plus 50 catégories."
  }
}

/**
 * Replaces a calendar's event categories: those with an id are kept (and updated), those
 * without are added, and the others are deleted (their events lose their category). The request
 * schema has checked them (`postCalendarSchema`); the database checks them again.
 */
export async function saveCalendarCategories(
  client: SupabaseClient,
  calendarId: number,
  categories: CategoryInput[]
) {
  const { error } = await client.rpc("update_calendar_categories", {
    target_calendar: calendarId,
    new_categories: toCategoryRows(categories)
  })

  if (error) throw categoriesError(error.message) ?? unknownError()
}

export function toCategoryRows(categories: CategoryInput[]) {
  return categories.map((category) => ({
    id: category.id ?? null,
    name: category.name,
    color: category.color,
    hidden: category.hidden
  }))
}

export function categoriesError(databaseMessage: string) {
  const issue = CATEGORY_ERRORS[databaseMessage]
  return issue && validationError([issue], "Les catégories du calendrier ne sont pas valides.")
}
