import type { Category } from "@@/models/Category"
import {
  CHARACTER_CATEGORIES_MAX,
  characterChangesSchema,
  type CharacterChanges
} from "@@/models/Characters"
import type { FormCategoryChanges } from "~/utils/category/categoryChanges"

export interface FormCharacterChanges extends FormCategoryChanges {
  visibility: "keep" | "public" | "private"
}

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

export function hasTooManyCategories(categories: Category[]): boolean {
  return categories.length > CHARACTER_CATEGORIES_MAX
}
