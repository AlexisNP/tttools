import { isPrivateCharacter } from "@@/models/Characters"
import {
  RELATIONSHIPS_MAX,
  type Relationship,
  type RelationshipRequest,
  type RelationshipTarget
} from "@@/models/Relationships"

export const TARGET_CHARACTER_FIELDS = `
  id,
  shortId:short_id,
  name,
  hidden,
  portraitPath:portrait_path,
  categoryLinks:character_categories_links (secret, category:character_categories (hidden))
`

export const TARGET_CATEGORY_FIELDS = `
  id,
  name,
  color,
  hidden
`

export const RELATIONSHIP_FIELDS = `
  id,
  name,
  hidden,
  color,
  character:characters!target_character_id (${TARGET_CHARACTER_FIELDS}),
  category:character_categories (${TARGET_CATEGORY_FIELDS}),
  event:calendar_events (${TARGET_EVENT_FIELDS})
`

export const LISTED_RELATIONSHIP_FIELDS = `
  id,
  name,
  hidden,
  color,
  characterId:target_character_id,
  category:character_categories (${TARGET_CATEGORY_FIELDS})
`

export interface StoredTargetCharacter {
  id: number
  shortId: string
  name: string
  hidden: boolean
  portraitPath: string | null
  categoryLinks: { secret: boolean; category: { hidden?: boolean } | null }[]
}

interface StoredTargetCategory extends Pick<RelationshipTarget, "id" | "name" | "color"> {
  hidden: boolean
}

export interface StoredTargets {
  character: StoredTargetCharacter | null
  category: StoredTargetCategory | null
  event?: StoredTargetEvent | null
}

export type StoredRelationship = Pick<Relationship, "id" | "name" | "hidden" | "color"> &
  StoredTargets

export type ListedRelationship = Omit<StoredRelationship, "character" | "event"> & {
  characterId: number | null
}

export function toSentTarget(
  { character, category, event }: StoredTargets,
  writers: DateWriters
): RelationshipTarget | null {
  if (character) {
    const { hidden, categoryLinks, ...shown } = character
    const categories = categoryLinks.flatMap(({ secret, category }) =>
      category ? [{ name: "", hidden: category.hidden, secret }] : []
    )
    return { type: "character", ...shown, isPrivate: isPrivateCharacter({ hidden, categories }) }
  }
  if (category) {
    const { hidden, ...shown } = category
    return { type: "category", ...shown, isPrivate: hidden }
  }
  return event ? toEventTarget(event, writers) : null
}

export function toSentRelationships(
  stored: StoredRelationship[],
  writers: DateWriters = new Map()
): Relationship[] {
  return stored.flatMap(({ id, name, hidden, color, ...targets }) => {
    const target = toSentTarget(targets, writers)
    return target ? [{ id, name, hidden, color, target }] : []
  })
}

export function toStoredTarget({ type, id }: RelationshipRequest["target"]) {
  return {
    target_character_id: type === "character" ? id : null,
    target_category_id: type === "category" ? id : null,
    target_event_id: type === "event" ? id : null
  }
}

const UNKNOWN_TARGET =
  "Ce personnage, cette catégorie ou cet évènement n'est pas dans le même monde, ou la relation mène au personnage lui-même."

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
