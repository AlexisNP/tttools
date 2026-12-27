import type { SupabaseClient } from "@supabase/supabase-js"
import {
  CHARACTER_PORTRAIT_BUCKET,
  CHARACTER_SECTIONS_MAX,
  type Character,
  type CharacterIssue,
  type CharacterPortraitIssue
} from "@@/models/Characters"
import type { RPGDate } from "@@/models/Date"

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
  updatedAt:updated_at
`

export const CHARACTER_FIELDS = `
  ${CHARACTER_CARD_FIELDS},
  wiki,
  worldId:world_id,
  sections:character_sections (${SECTION_FIELDS}),
  world:worlds (
    id,
    name,
    gmId:gm_id,
    authorName:author_name,
    scene,
    state
  )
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

export type StoredCharacter = Character & {
  hiddenDates?: { birth: RPGDate | null; death: RPGDate | null } | null
}

export function withHiddenDates({ hiddenDates, ...character }: StoredCharacter): Character {
  if (!hiddenDates) return character
  return {
    ...character,
    birth: hiddenDates.birth ?? character.birth,
    death: hiddenDates.death ?? character.death,
    hiddenBirth: Boolean(hiddenDates.birth),
    hiddenDeath: Boolean(hiddenDates.death)
  }
}

export const SECTION_EDITS_FIELDS = "sectionEdits:character_sections (updatedAt:updated_at)"

export type StoredCharacterCard = StoredCharacter & {
  createdAt: string
  sectionEdits: { updatedAt: string }[]
}

export function toCharacterCard({ sectionEdits, ...character }: StoredCharacterCard): Character {
  const edits = [
    character.createdAt,
    character.updatedAt ?? "",
    ...sectionEdits.map(({ updatedAt }) => updatedAt)
  ]
  return { ...withHiddenDates(character), updatedAt: edits.toSorted().at(-1) }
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

const PORTRAIT_ISSUE_MESSAGES: Record<CharacterPortraitIssue["code"], string> = {
  missing: "Aucune image de portrait n'a été envoyée.",
  wrong_type: "Le portrait doit être une image WebP, JPEG ou PNG.",
  too_large: "Le portrait doit faire 1 Mo au plus."
}

export function portraitIssuesError(issues: CharacterPortraitIssue[]) {
  return fieldIssuesError(
    issues,
    PORTRAIT_ISSUE_MESSAGES,
    "Le portrait du personnage n'est pas valide."
  )
}

export async function removeCharacterPortraits(
  client: SupabaseClient,
  characterId: number,
  keep?: string
) {
  const bucket = client.storage.from(CHARACTER_PORTRAIT_BUCKET)
  const { data: files, error } = await bucket.list(String(characterId))
  if (error) {
    console.error(`Character ${characterId}: could not list the portrait files`, error.message)
    return
  }

  const paths = files.map((file) => `${characterId}/${file.name}`).filter((path) => path !== keep)
  if (!paths.length) return

  const { error: removeError } = await bucket.remove(paths)
  if (removeError) {
    console.error(
      `Character ${characterId}: could not delete the portrait files`,
      removeError.message
    )
  }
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
