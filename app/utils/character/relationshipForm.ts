import type { Category } from "@@/models/Category"
import { isPrivateCharacter, type Character } from "@@/models/Characters"
import {
  RELATIONSHIP_NAME_MAX,
  type Relationship,
  type RelationshipRequest,
  type RelationshipTarget
} from "@@/models/Relationships"
import { toSearchText } from "~/utils/text/search"
import { capitalize } from "~/utils/text/strings"

export interface FormRelationship {
  target: RelationshipTarget | null
  name: string
  hidden: boolean
}

export function toFormRelationship(relationship?: Relationship | null): FormRelationship {
  return {
    target: relationship?.target ?? null,
    name: relationship?.name ?? "",
    hidden: relationship?.hidden ?? false
  }
}

export function isValidFormRelationship(
  form: FormRelationship
): form is FormRelationship & { target: RelationshipTarget } {
  const { length } = form.name.trim()
  return !!form.target && length > 0 && length <= RELATIONSHIP_NAME_MAX
}

export function toRelationship({
  target,
  name,
  hidden
}: FormRelationship & { target: RelationshipTarget }): RelationshipRequest {
  return { target: { type: target.type, id: target.id }, name: name.trim(), hidden }
}

export function isSameTarget(
  a: Pick<RelationshipTarget, "type" | "id">,
  b: Pick<RelationshipTarget, "type" | "id">
): boolean {
  return a.type === b.type && a.id === b.id
}

export function toRelationshipTargets(
  characters: Character[],
  categories: Category[],
  locale?: string
): RelationshipTarget[] {
  const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true })
  const byName = (a: RelationshipTarget, b: RelationshipTarget) => collator.compare(a.name, b.name)
  return [
    ...characters
      .map((character): RelationshipTarget => ({
        type: "character",
        id: character.id,
        shortId: character.shortId,
        name: character.name,
        portraitPath: character.portraitPath,
        isPrivate: isPrivateCharacter(character)
      }))
      .sort(byName),
    ...categories
      .flatMap(({ id, name, color, hidden }): RelationshipTarget[] =>
        id === undefined ? [] : [{ type: "category", id, name, color, isPrivate: !!hidden }]
      )
      .sort(byName)
  ]
}

export function findTargets(targets: RelationshipTarget[], query: string): RelationshipTarget[] {
  const searched = toSearchText(query)
  return targets.filter(({ name }) => toSearchText(name).includes(searched))
}

export function targetName({ type, name }: Pick<RelationshipTarget, "type" | "name">): string {
  return type === "category" ? capitalize(name) : name
}
