import type { Category, LinkedCategory } from "@@/models/Category"

export type CategoryChangeMap = Map<number, "add" | "remove">

export type CategoryShare = boolean | "indeterminate"

export function categoryCounts(linked: LinkedCategory[][]): Map<number | undefined, number> {
  const counts = new Map<number | undefined, number>()
  for (const { id } of linked.flat()) counts.set(id, (counts.get(id) ?? 0) + 1)
  return counts
}

export function categoryShare(count: number, total: number): CategoryShare {
  if (!count) return false
  return count === total || "indeterminate"
}

export function toggleCategory(changes: CategoryChangeMap, id: number, stored: CategoryShare) {
  const change = changes.get(id)
  if (stored === "indeterminate") {
    if (change === "remove") changes.delete(id)
    else changes.set(id, change ? "remove" : "add")
  } else if (change) changes.delete(id)
  else changes.set(id, stored ? "remove" : "add")
}

export function categoriesAfter(
  changes: CategoryChangeMap,
  linked: LinkedCategory[],
  known: Category[]
): LinkedCategory[] {
  const owned = new Map(linked.map((category) => [category.id, category]))
  return known.flatMap((category) => {
    const { id } = category
    const change = id === undefined ? undefined : changes.get(id)
    const isKept = change ? change === "add" : owned.has(id)
    if (!isKept) return []
    return owned.get(id)?.secret ? { ...category, secret: true } : category
  })
}

export function toCategoryChanges(changes: CategoryChangeMap) {
  const idsTo = (change: "add" | "remove") =>
    [...changes].flatMap(([id, asked]) => (asked === change ? [id] : []))
  const [addCategoryIds, removeCategoryIds] = [idsTo("add"), idsTo("remove")]
  return {
    ...(addCategoryIds.length > 0 && { addCategoryIds }),
    ...(removeCategoryIds.length > 0 && { removeCategoryIds })
  }
}
