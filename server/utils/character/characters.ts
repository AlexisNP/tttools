import type { SupabaseClient } from "@supabase/supabase-js"
import {
  CHARACTER_PORTRAIT_BUCKET,
  CHARACTER_SECTIONS_MAX,
  type CalendarCharacter,
  type Character,
  type CharacterMap,
  type CharacterIssue
} from "@@/models/Characters"
import type { RPGDate } from "@@/models/Date"
import type { ImageIssue } from "@@/models/Image"

export const SECTION_FIELDS = `
  id,
  title,
  content,
  hidden
`

export const CHARACTER_CARD_FIELDS = `
  id,
  shortId:short_id,
  name,
  description,
  hidden,
  calendarId:calendar_id,
  birth,
  death,
  portraitPath:portrait_path,
  createdAt:created_at,
  updatedAt:updated_at,
  ${CHARACTER_CATEGORIES}
`

export const PAGE_WORLD_FIELDS = `
  id,
  name,
  gmId:gm_id,
  authorName:author_name,
  scene,
  state,
  moderation
`

export const CHARACTER_FIELDS = `
  ${CHARACTER_CARD_FIELDS},
  pronouns,
  wiki,
  moderation,
  worldId:world_id,
  sections:character_sections (${SECTION_FIELDS}),
  relationships:character_relationships!character_id (${RELATIONSHIP_FIELDS}),
  maps:relationship_map_items (map:relationship_maps (id, shortId:short_id, name, hidden)),
  world:worlds (${PAGE_WORLD_FIELDS})
`

export const FULL_CHARACTER_FIELDS = `
  ${CHARACTER_CARD_FIELDS},
  pronouns,
  wiki,
  moderation,
  sections:character_sections (${SECTION_FIELDS}),
  relationships:character_relationships!character_id (${LISTED_RELATIONSHIP_FIELDS})
`

export const LISTED_CHARACTER_FIELDS = `
  ${CHARACTER_CARD_FIELDS},
  eventRelationships:character_relationships!character_id (id)
`

export const PUBLIC_CHARACTER_FIELDS = `
  ${CHARACTER_FIELDS},
  calendar:calendars (
    id,
    shortId:short_id,
    name,
    today,
    months:calendar_months (${MONTH_FIELDS}),
    weekdays,
    weekStart:week_start,
    leapRules:leap_rules,
    seasons,
    eras
  )
`

export const HIDDEN_DATES_FIELDS = "hiddenDates:character_hidden_dates (birth, death)"

interface StoredCharacterParts {
  categoryLinks: StoredCategoryLink[]
  hiddenDates?: { birth: RPGDate | null; death: RPGDate | null } | null
}

export type Stored<T extends CalendarCharacter> = Omit<T, "categories"> & StoredCharacterParts
export type StoredCharacter = Stored<Omit<Character, "relationships" | "maps">>
export type StoredCharacterPage = StoredCharacter & {
  relationships: StoredRelationship[]
  maps: { map: CharacterMap | null }[]
}
export type StoredListedCharacter = StoredCharacter & { eventRelationships: { id: number }[] }
export type StoredFullCharacter = StoredCharacter & { relationships: ListedRelationship[] }

export function toSentCharacter<T extends Omit<CalendarCharacter, "categories">>({
  hiddenDates,
  categoryLinks,
  ...stored
}: T & StoredCharacterParts) {
  const character = { ...stored, categories: toSentCategories(categoryLinks) }
  if (!hiddenDates) return character
  return {
    ...character,
    birth: hiddenDates.birth ?? character.birth,
    death: hiddenDates.death ?? character.death,
    hiddenBirth: Boolean(hiddenDates.birth),
    hiddenDeath: Boolean(hiddenDates.death)
  }
}

export function sortMaps<T extends CharacterMap>(maps: T[]): T[] {
  return maps.toSorted((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }))
}

export async function toCharacterPage(
  client: SupabaseClient,
  { relationships, maps, ...character }: StoredCharacterPage
): Promise<Character> {
  const writers = await readEventDateWriters(client, relationships)
  return {
    ...toSentCharacter(character),
    relationships: toSentRelationships(relationships, writers),
    maps: sortMaps(maps.flatMap(({ map }) => map ?? []))
  }
}

export function toFullCharacters(stored: StoredFullCharacter[]): Character[] {
  const targets = new Map<number, StoredTargetCharacter>(
    stored.map(({ id, shortId, name, hidden, portraitPath = null, categoryLinks }) => [
      id,
      { id, shortId, name, hidden, portraitPath, categoryLinks }
    ])
  )
  return stored.map(({ relationships, ...character }) => ({
    ...toSentCharacter(character),
    relationships: toSentRelationships(
      relationships.map(({ characterId, ...relationship }) => ({
        ...relationship,
        character: (characterId && targets.get(characterId)) || null
      }))
    )
  }))
}

export function toCharacterCard(character: StoredCharacter): Character {
  return { ...toSentCharacter(character), updatedAt: character.updatedAt ?? character.createdAt }
}

export function toListedCharacter({
  eventRelationships,
  ...character
}: StoredListedCharacter): Character {
  return { ...toCharacterCard(character), hasEventRelationships: eventRelationships.length > 0 }
}

const CHARACTER_ISSUE_MESSAGES: Record<CharacterIssue["code"], string> = {
  death_before_birth: "Le décès est avant la naissance."
}

export function characterIssuesError(issues: CharacterIssue[]) {
  return fieldIssuesError(issues, CHARACTER_ISSUE_MESSAGES, "Le personnage n'est pas valide.")
}

const CHARACTER_NOT_SAVED = "Le personnage n'a pas pu être enregistré."

const SAVE_ERRORS = {
  ...issuesByCode("id", {
    character_not_found: "Ce personnage n'existe pas ou ne vous appartient pas."
  }),
  ...issuesByCode("calendarId", {
    unknown_calendar: "Ce calendrier n'est pas dans le monde du personnage."
  }),
  ...issuesByCode("categoryIds", {
    unknown_category: "Une de ces catégories n'est pas dans le monde du personnage."
  })
}

export function characterSaveError(
  error: { code: string; message: string },
  calendarId: number | null
) {
  const code = error.code === "42501" && calendarId ? "unknown_calendar" : error.message
  const issue = SAVE_ERRORS[code]
  return issue ? validationError([issue], CHARACTER_NOT_SAVED) : writeError(error)
}

export function sectionWriteError(error: { message: string }) {
  if (error.message !== "too_many_rows") return unknownError()
  const message = `Un personnage a ${CHARACTER_SECTIONS_MAX} sections au plus.`
  return validationError([{ path: [], code: "too_many_rows", message }], message)
}

const PORTRAIT_ISSUE_MESSAGES: Record<ImageIssue["code"], string> = {
  missing: "Aucune image de portrait n'a été envoyée.",
  wrong_type: "Le portrait doit être une image WebP, JPEG ou PNG.",
  too_large: "Le portrait doit faire 1 Mo au plus."
}

export function portraitIssuesError(issues: ImageIssue[]) {
  return fieldIssuesError(
    issues,
    PORTRAIT_ISSUE_MESSAGES,
    "Le portrait du personnage n'est pas valide."
  )
}

const PORTRAITS_PER_DELETION = 500

export async function removeWorldPortraits(client: SupabaseClient, worldId: number) {
  const characters = await allRows<{ portrait_path: string }>((from, to) =>
    client
      .from("characters")
      .select("portrait_path", { count: "exact" })
      .eq("world_id", worldId)
      .not("portrait_path", "is", null)
      .order("id")
      .range(from, to)
  )

  const paths = characters.map((character) => character.portrait_path)
  for (let start = 0; start < paths.length; start += PORTRAITS_PER_DELETION) {
    const { error } = await client.storage
      .from(CHARACTER_PORTRAIT_BUCKET)
      .remove(paths.slice(start, start + PORTRAITS_PER_DELETION))
    if (error) {
      console.error(`World ${worldId}: could not delete the portrait files`, error.message)
      return
    }
  }
}
