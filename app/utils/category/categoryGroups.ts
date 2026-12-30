import { sortCategories, type Category } from "@@/models/Category"

export interface CategoryGroup<T> {
  key: "none" | number
  category: Category | null
  total: number
  items: T[]
}

export function groupByCategory<T extends { category?: Category | null; categories?: Category[] }>(
  items: T[],
  categories: Category[]
): CategoryGroup<T>[] {
  const lines = items.flatMap((item) => {
    const ids = (item.categories ?? [item.category]).flatMap((category) => category?.id ?? [])
    return (ids.length ? ids : (["none"] as const)).map((key) => ({ key, item }))
  })
  const byCategory = Map.groupBy(lines, ({ key }) => key)
  const groups = [
    { key: "none" as const, category: null },
    ...sortCategories(categories).flatMap((category) =>
      category.id === undefined ? [] : [{ key: category.id, category }]
    )
  ]

  return groups.flatMap(({ key, category }) => {
    const grouped = byCategory.get(key)?.map(({ item }) => item)
    return grouped ? [{ key, category, total: grouped.length, items: grouped }] : []
  })
}

export function pageOfGroups<G extends { items: unknown[] }>(
  groups: G[],
  page: number,
  size: number
): G[] {
  const from = (page - 1) * size
  let position = 0

  return groups.flatMap((group) => {
    const start = Math.max(from - position, 0)
    const end = from + size - position
    position += group.items.length

    const items = end > 0 ? group.items.slice(start, end) : []
    return items.length ? [{ ...group, items }] : []
  })
}
