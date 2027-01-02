import { sortCategories, type Category, type LinkedCategory } from "@@/models/Category"

export interface StoredCategoryLink {
  secret: boolean
  category: Category | null
}

export function toSentCategories(links: StoredCategoryLink[]): LinkedCategory[] {
  return sortCategories(
    links.flatMap(({ secret, category }) =>
      category ? [secret ? { ...category, secret } : category] : []
    )
  )
}
