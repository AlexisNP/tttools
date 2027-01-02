import type { Category } from "@@/models/Category"
import type { RPGColor } from "@@/models/Color"
import { isPrivateCharacter, type Character } from "@@/models/Characters"
import {
  RELATIONSHIP_NAME_MAX,
  RELATIONSHIP_TARGETS,
  type Relationship,
  type RelationshipRequest,
  type RelationshipTarget
} from "@@/models/Relationships"
import { compareRPGDates } from "#shared/utils/calendar"
import { toSearchText } from "~/utils/text/search"
import { capitalize } from "~/utils/text/strings"

export const TARGET_KINDS = ["characters", "events"] as const
export type TargetKind = (typeof TARGET_KINDS)[number]

export function targetKind({ type }: Pick<RelationshipTarget, "type">): TargetKind {
  return type === "event" ? "events" : "characters"
}

export interface FormRelationship {
  target: RelationshipTarget | null
  name: string
  color?: RPGColor
  hidden: boolean
}

export function toFormRelationship(
  relationship?: Relationship | null,
  target: RelationshipTarget | null = null
): FormRelationship {
  return {
    target: relationship?.target ?? target,
    name: relationship?.name ?? "",
    color: relationship?.color ?? undefined,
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
  color,
  hidden
}: FormRelationship & { target: RelationshipTarget }): RelationshipRequest {
  return {
    target: { type: target.type, id: target.id },
    name: name.trim(),
    color: color ?? null,
    hidden
  }
}

function compareEvents(a: RelationshipTarget["event"], b: RelationshipTarget["event"]): number {
  if (!a || !b) return 0
  return a.calendar.id - b.calendar.id || compareRPGDates(a.date, b.date)
}

export function sortTargets(targets: RelationshipTarget[], locale?: string): RelationshipTarget[] {
  const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true })
  const rank = ({ type }: RelationshipTarget) => RELATIONSHIP_TARGETS.indexOf(type)
  return targets.toSorted(
    (a, b) =>
      rank(a) - rank(b) || compareEvents(a.event, b.event) || collator.compare(a.name, b.name)
  )
}

export function toRelationshipTargets(
  characters: Character[],
  categories: Category[],
  locale?: string
): RelationshipTarget[] {
  return sortTargets(
    [
      ...characters.map((character): RelationshipTarget => ({
        type: "character",
        id: character.id,
        shortId: character.shortId,
        name: character.name,
        portraitPath: character.portraitPath,
        isPrivate: isPrivateCharacter(character)
      })),
      ...categories.flatMap(({ id, name, color, hidden }): RelationshipTarget[] =>
        id === undefined ? [] : [{ type: "category", id, name, color, isPrivate: !!hidden }]
      )
    ],
    locale
  )
}

export function findTargets(targets: RelationshipTarget[], query: string): RelationshipTarget[] {
  const searched = toSearchText(query)
  return targets.filter(({ name }) => toSearchText(name).includes(searched))
}

export function targetName({ type, name }: Pick<RelationshipTarget, "type" | "name">): string {
  return type === "category" ? capitalize(name) : name
}
