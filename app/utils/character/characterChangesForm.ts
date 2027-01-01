import type { Category } from "@@/models/Category"
import {
  CHARACTER_CATEGORIES_MAX,
  characterChangesSchema,
  type CharacterChanges
} from "@@/models/Characters"
import { toCategoryChanges, type CategoryChangeMap } from "~/utils/category/categoryChanges"

export interface FormCharacterChanges {
  categories: CategoryChangeMap
  visibility: "keep" | "public" | "private"
}

export function toFormCharacterChanges(): FormCharacterChanges {
  return { categories: new Map(), visibility: "keep" }
}

export function toCharacterChanges({
  categories,
  visibility
}: FormCharacterChanges): CharacterChanges {
  return {
    ...toCategoryChanges(categories),
    ...(visibility !== "keep" && { hidden: visibility === "private" })
  }
}

export function isValidFormCharacterChanges(form: FormCharacterChanges): boolean {
  return characterChangesSchema.safeParse(toCharacterChanges(form)).success
}

export function hasTooManyCategories(categories: Category[]): boolean {
  return categories.length > CHARACTER_CATEGORIES_MAX
}
