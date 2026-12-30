import type { SupabaseClient } from "@supabase/supabase-js"
import { sortCategories, type Category } from "@@/models/Category"

export const CHARACTER_CATEGORIES = `categories:character_categories!character_categories_links (${CATEGORY_FIELDS})`

const CATEGORIES_ERRORS = {
  ...issuesByCode("id", {
    world_not_found: "Ce monde n'existe pas ou ne vous appartient pas."
  }),
  ...issuesByCode("categories", {
    same_category_name: "Deux catégories ont le même nom.",
    unknown_category: "Une catégorie n'appartient pas à ce monde, ou apparaît deux fois.",
    too_many_categories: "Un monde a au plus 50 catégories de personnages."
  })
}

export function characterCategoriesError(databaseMessage: string) {
  return knownIssueError(
    CATEGORIES_ERRORS[databaseMessage],
    "Les catégories de personnages n'ont pas pu être enregistrées."
  )
}

export async function characterCategories(
  client: SupabaseClient,
  worldId: number
): Promise<Category[]> {
  const { data, error } = await client
    .from("character_categories")
    .select(CATEGORY_FIELDS)
    .eq("world_id", worldId)
    .overrideTypes<Category[], { merge: false }>()
  if (error) throw unknownError()
  return sortCategories(data)
}
