import { isPrivateCharacter } from "@@/models/Characters"
import {
  RELATIONSHIPS_MAX,
  type Relationship,
  type RelationshipRequest,
  type RelationshipTarget
} from "@@/models/Relationships"

export const RELATIONSHIP_FIELDS = `
  id,
  name,
  hidden,
  character:characters!target_character_id (
    id,
    shortId:short_id,
    name,
    hidden,
    portraitPath:portrait_path,
    categoryLinks:character_categories_links (category:character_categories (hidden))
  ),
  category:character_categories (id, name, color, hidden)
`

interface StoredTargetCharacter {
  id: number
  shortId: string
  name: string
  hidden: boolean
  portraitPath: string | null
  categoryLinks: { category: { hidden: boolean } | null }[]
}

interface StoredTargetCategory extends Pick<RelationshipTarget, "id" | "name" | "color"> {
  hidden: boolean
}

export interface StoredRelationship extends Pick<Relationship, "id" | "name" | "hidden"> {
  character: StoredTargetCharacter | null
  category: StoredTargetCategory | null
}

function toSentTarget({
  character,
  category
}: Pick<StoredRelationship, "character" | "category">): RelationshipTarget | null {
  if (character) {
    const { hidden, categoryLinks, ...shown } = character
    const categories = categoryLinks.flatMap((link) =>
      link.category ? [{ name: "", hidden: link.category.hidden }] : []
    )
    return { type: "character", ...shown, isPrivate: isPrivateCharacter({ hidden, categories }) }
  }
  if (category) {
    const { hidden, ...shown } = category
    return { type: "category", ...shown, isPrivate: hidden }
  }
  return null
}

export function toSentRelationships(stored: StoredRelationship[]): Relationship[] {
  return stored.flatMap(({ id, name, hidden, ...targets }) => {
    const target = toSentTarget(targets)
    return target ? [{ id, name, hidden, target }] : []
  })
}

export function toStoredTarget({ type, id }: RelationshipRequest["target"]) {
  return {
    target_character_id: type === "character" ? id : null,
    target_category_id: type === "category" ? id : null
  }
}

const UNKNOWN_TARGET =
  "Ce personnage ou cette catégorie n'est pas dans le même monde, ou la relation mène au personnage lui-même."

export function relationshipWriteError(error: { code: string; message: string }) {
  if (error.message === "too_many_rows") {
    const message = `Un personnage a ${RELATIONSHIPS_MAX} relations au plus.`
    return validationError([{ path: [], code: "too_many_rows", message }], message)
  }
  if (error.code === "42501" || error.code === "23514") {
    return validationError(
      [{ path: ["target"], code: "unknown_target", message: UNKNOWN_TARGET }],
      "La relation n'a pas pu être enregistrée."
    )
  }
  return unknownError()
}
