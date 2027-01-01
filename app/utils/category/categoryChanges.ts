import type { Category, LinkedCategory } from "@@/models/Category"

export interface FormCategoryChanges {
  categories: Map<number, "add" | "remove">
}

export type CategoryShare = boolean | "indeterminate"

interface Categorised {
  categories?: LinkedCategory[]
}

export function categoryCounts(items: Categorised[]): Map<number | undefined, number> {
  const counts = new Map<number | undefined, number>()
  for (const { id } of items.flatMap(({ categories }) => categories ?? [])) {
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return counts
}

export function categoryShare(count: number, total: number): CategoryShare {
  if (!count) return false
  return count === total || "indeterminate"
}

export function toggleCategory(
  { categories }: FormCategoryChanges,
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
  { categories: changes }: FormCategoryChanges,
  item: Categorised,
  known: Category[]
): LinkedCategory[] {
  const owned = new Map(item.categories?.map((category) => [category.id, category]))
  return known.flatMap((category) => {
    const { id } = category
    const change = id === undefined ? undefined : changes.get(id)
    const isKept = change ? change === "add" : owned.has(id)
    if (!isKept) return []
    return owned.get(id)?.secret ? { ...category, secret: true } : category
  })
}
