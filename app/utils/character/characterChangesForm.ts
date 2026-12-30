import { characterChangesSchema, type CharacterChanges } from "@@/models/Characters"

export interface FormCharacterChanges {
  category: string
  visibility: "keep" | "public" | "private"
}

export function toFormCharacterChanges(): FormCharacterChanges {
  return { category: "keep", visibility: "keep" }
}

export function toCharacterChanges(
  { category, visibility }: FormCharacterChanges,
  categoryIds: number[]
): CharacterChanges {
  const chosen = category === "keep" || category === "none" ? [] : [Number(category)]
  return {
    ...(category !== "keep" && {
      addCategoryIds: chosen,
      removeCategoryIds: categoryIds.filter((id) => !chosen.includes(id))
    }),
    ...(visibility !== "keep" && { hidden: visibility === "private" })
  }
}

export function isValidFormCharacterChanges(
  form: FormCharacterChanges,
  categoryIds: number[]
): boolean {
  return characterChangesSchema.safeParse(toCharacterChanges(form, categoryIds)).success
}
