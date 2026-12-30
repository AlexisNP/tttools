import type { SupabaseClient } from "@supabase/supabase-js"
import { CATEGORY_MAX, sortCategories, type Category } from "@@/models/Category"
import type { CharacterCategory } from "@@/models/Characters"

export const CHARACTER_CATEGORIES = `categoryLinks:character_categories_links (secret, category:character_categories (${CATEGORY_FIELDS}))`

export interface StoredCategoryLink {
  secret: boolean
  category: Category | null
}

export function toSentCategories(links: StoredCategoryLink[]): CharacterCategory[] {
  return sortCategories(
    links.flatMap(({ secret, category }) =>
      category ? [secret ? { ...category, secret } : category] : []
    )
  )
}

const CATEGORIES_ERRORS: Record<string, RequestIssue> = {
  ...SAME_CATEGORY_NAME,
  ...issuesByCode("id", {
    world_not_found: "Ce monde n'existe pas ou ne vous appartient pas."
  }),
  ...issuesByCode("categories", {
    unknown_category: "Une catégorie n'appartient pas à ce monde, ou apparaît deux fois.",
    too_many_categories: `Un monde a au plus ${CATEGORY_MAX} catégories de personnages.`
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
