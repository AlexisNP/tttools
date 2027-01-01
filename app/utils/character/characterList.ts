import type { Category } from "@@/models/Category"
import { isPrivateCharacter, type Character } from "@@/models/Characters"
import { groupByCategory, type CategoryGroup } from "~/utils/category/categoryGroups"
import { toSearchText } from "~/utils/text/search"

export const CHARACTERS_PER_PAGE = 50

export type CharacterListOrder = "category" | "name" | "edit"

export interface CharacterListFilters {
  query: string
  category: "all" | "none" | number
  visibility: "all" | "public" | "private"
}

export interface CharacterGroup extends Omit<CategoryGroup<Character>, "key"> {
  key: "all" | CategoryGroup<Character>["key"]
}

export function filterCharacters(
  characters: Character[],
  { query, category, visibility }: CharacterListFilters
): Character[] {
  const searched = toSearchText(query)

  return characters.filter(
    (character) =>
      [character.name, character.description ?? ""].some((text) =>
        toSearchText(text).includes(searched)
      ) &&
      (category === "all" ||
        (category === "none"
          ? !character.categories?.length
          : character.categories?.some(({ id }) => id === category))) &&
      (visibility === "all" || isPrivateCharacter(character) === (visibility === "private"))
  )
}

export function sortCharacters<T extends Pick<Character, "id" | "name" | "updatedAt">>(
  characters: T[],
  order: CharacterListOrder,
  locale: string
): T[] {
  const byName = new Intl.Collator(locale, { sensitivity: "base", numeric: true })
  const editedAt = ({ updatedAt }: T) => Date.parse(updatedAt ?? "") || 0

  return characters.toSorted(
    (a, b) =>
      (order === "edit" ? editedAt(b) - editedAt(a) : 0) ||
      byName.compare(a.name, b.name) ||
      a.id - b.id
  )
}

export function groupCharacters(
  characters: Character[],
  categories: Category[],
  order: CharacterListOrder
): CharacterGroup[] {
  if (order === "category") {
    return groupByCategory(characters, categories, (character) => character.categories ?? [])
  }
  if (!characters.length) return []
  return [{ key: "all", category: null, total: characters.length, items: characters }]
}
