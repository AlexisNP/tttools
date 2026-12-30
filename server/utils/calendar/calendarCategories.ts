import type { SupabaseClient } from "@supabase/supabase-js"
import { CATEGORY_MAX } from "@@/models/Category"

/** Database errors of update_calendar_categories, as request issues */
const CATEGORY_ERRORS: Record<string, RequestIssue> = {
  ...SAME_CATEGORY_NAME,
  ...issuesByCode("categories", {
    unknown_category: "Une catégorie n'appartient pas à ce calendrier, ou apparaît deux fois.",
    too_many_categories: `Un calendrier a au plus ${CATEGORY_MAX} catégories.`
  })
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

export function categoriesError(databaseMessage: string) {
  const issue = CATEGORY_ERRORS[databaseMessage]
  return issue && validationError([issue], "Les catégories du calendrier ne sont pas valides.")
}
