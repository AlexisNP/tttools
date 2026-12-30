import { characterChangesSchema, type CharacterChanges } from "@@/models/Characters"

export interface FormCharacterChanges {
  category: string
  visibility: "keep" | "public" | "private"
}

export function toFormCharacterChanges(): FormCharacterChanges {
  return { category: "keep", visibility: "keep" }
}

export function toCharacterChanges({
  category,
  visibility
}: FormCharacterChanges): CharacterChanges {
  return {
    ...(category !== "keep" && { categoryId: category === "none" ? null : Number(category) }),
    ...(visibility !== "keep" && { hidden: visibility === "private" })
  }
}

export function isValidFormCharacterChanges(form: FormCharacterChanges): boolean {
  return characterChangesSchema.safeParse(toCharacterChanges(form)).success
}
