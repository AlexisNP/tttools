import type { Category } from "@@/models/Category"
import {
  CHARACTER_CATEGORIES_MAX,
  characterChangesSchema,
  type Character,
  type CharacterCategory,
  type CharacterChanges
} from "@@/models/Characters"

export interface FormCharacterChanges {
  categories: Map<number, "add" | "remove">
  visibility: "keep" | "public" | "private"
}

export type CategoryShare = boolean | "indeterminate"

export function toFormCharacterChanges(): FormCharacterChanges {
  return { categories: new Map(), visibility: "keep" }
}

export function toCharacterChanges({
  categories,
  visibility
}: FormCharacterChanges): CharacterChanges {
  const idsTo = (change: "add" | "remove") =>
    [...categories].flatMap(([id, asked]) => (asked === change ? [id] : []))
  const [addCategoryIds, removeCategoryIds] = [idsTo("add"), idsTo("remove")]
  return {
    ...(addCategoryIds.length > 0 && { addCategoryIds }),
    ...(removeCategoryIds.length > 0 && { removeCategoryIds }),
    ...(visibility !== "keep" && { hidden: visibility === "private" })
  }
}

export function isValidFormCharacterChanges(form: FormCharacterChanges): boolean {
  return characterChangesSchema.safeParse(toCharacterChanges(form)).success
}

export function categoryCounts(
  characters: Pick<Character, "categories">[]
): Map<number | undefined, number> {
  const counts = new Map<number | undefined, number>()
  for (const { id } of characters.flatMap(({ categories }) => categories ?? [])) {
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return counts
}

export function categoryShare(count: number, total: number): CategoryShare {
  if (!count) return false
  return count === total || "indeterminate"
}

export function toggleCategory(
  { categories }: FormCharacterChanges,
  id: number,
  stored: CategoryShare
) {
  const change = categories.get(id)
  if (stored === "indeterminate") {
    if (change === "remove") categories.delete(id)
    else categories.set(id, change ? "remove" : "add")
  } else if (change) categories.delete(id)
  else categories.set(id, stored ? "remove" : "add")
}

export function categoriesAfter(
  { categories: changes }: FormCharacterChanges,
  character: Pick<Character, "categories">,
  known: Category[]
): CharacterCategory[] {
  const owned = new Map(character.categories?.map((category) => [category.id, category]))
  return known.flatMap((category) => {
    const { id } = category
    const change = id === undefined ? undefined : changes.get(id)
    const isKept = change ? change === "add" : owned.has(id)
    if (!isKept) return []
    return owned.get(id)?.secret ? { ...category, secret: true } : category
  })
}

export function hasTooManyCategories(categories: Category[]): boolean {
  return categories.length > CHARACTER_CATEGORIES_MAX
}
