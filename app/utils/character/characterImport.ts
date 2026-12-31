import { CALENDAR_EXPORT_FORMAT } from "@@/models/CalendarExport"
import {
  CHARACTERS_ARCHIVE_MAX,
  CHARACTERS_FILE_MAX,
  charactersExportSchema,
  type ReadCharactersExport
} from "@@/models/CharacterExport"
import {
  CHARACTER_NAME_MAX,
  CHARACTER_PORTRAIT_MAX_BYTES,
  characterPortraitIssues
} from "@@/models/Characters"
import type { ValidationError } from "@@/models/Errors"
import { IMAGE_TYPES } from "@@/models/Image"
import { isZip } from "~/utils/browser/exportFile"
import { tryCatch } from "~/utils/errors/tryCatch"

export const characterImportParts = [
  "name",
  "pronouns",
  "description",
  "dates",
  "wiki",
  "portrait",
  "categories",
  "sections",
  "relationships"
] as const
export type CharacterImportPart = (typeof characterImportParts)[number]

type WholeProblem =
  | "not_characters_file"
  | "calendar_file"
  | "too_large"
  | "newer_version"
  | "invalid_categories"
  | "invalid_calendars"
  | "world_full"
  | "categories_full"
  | "world_changed"
  | "unknown"

export type CharacterImportProblem =
  | { code: WholeProblem }
  | {
      code: "invalid_character"
      number: number
      name?: string
      part?: CharacterImportPart
      item?: number
      isTooLong?: boolean
      more: number
    }

export class CharacterImportError extends Error {
  constructor(readonly problem: CharacterImportProblem) {
    super(`Character import failed: ${problem.code}`)
  }
}

export interface CharactersFile {
  data: ReadCharactersExport
  images: Map<string, Blob>
}

interface ImportIssue {
  path: PropertyKey[]
  code: string
}

const CHARACTERS_FILE_NAME = "characters.json"
const ROOT_JSON = /^[^/\\]+\.json$/i
const PORTRAIT = /^portraits\/\d+\.(webp|jpg|png)$/
const CHARACTERS_AT_ONCE = 50

const fail = (code: WholeProblem) => new CharacterImportError({ code })

async function unpack(bytes: Uint8Array): Promise<{ text: string; images: Map<string, Blob> }> {
  const { strFromU8, unzipSync } = await import("fflate")
  let entries: Record<string, Uint8Array>
  let total = 0
  let isTooLarge = false
  try {
    entries = unzipSync(bytes, {
      filter: ({ name, size, originalSize }) => {
        const unpacked = Math.max(size, originalSize)
        if (PORTRAIT.test(name)) {
          if (unpacked > CHARACTER_PORTRAIT_MAX_BYTES) return false
        } else if (!ROOT_JSON.test(name)) return false
        else if (unpacked > CHARACTERS_FILE_MAX) isTooLarge = true

        total += unpacked
        if (total > CHARACTERS_ARCHIVE_MAX) isTooLarge = true
        return !isTooLarge
      }
    })
  } catch {
    throw fail("not_characters_file")
  }
  if (isTooLarge) throw fail("too_large")

  const texts = Object.keys(entries).filter((name) => ROOT_JSON.test(name))
  const main = texts.includes(CHARACTERS_FILE_NAME)
    ? CHARACTERS_FILE_NAME
    : texts.length === 1
      ? texts[0]
      : undefined
  if (!main) throw fail("not_characters_file")

  const types = Object.entries(IMAGE_TYPES)
  const images = new Map<string, Blob>()
  for (const [name, image] of Object.entries(entries)) {
    const extension = PORTRAIT.exec(name)?.[1]
    const type = types.find(([, known]) => known === extension)?.[0]
    if (type) images.set(name, new Blob([image as Uint8Array<ArrayBuffer>], { type }))
  }
  return { text: strFromU8(entries[main]!), images }
}

export async function withSafeSections(file: unknown): Promise<unknown> {
  const characters = (file as { characters?: unknown } | null)?.characters
  if (!Array.isArray(characters)) return file

  const hasText = (section: { content?: unknown } | null): section is { content: string } =>
    typeof section?.content === "string" && section.content !== ""
  const hasSections = (character: { sections?: unknown } | null) =>
    Array.isArray(character?.sections) && character.sections.some(hasText)
  if (!characters.some(hasSections)) return file

  const [{ generateHTML, generateJSON }, { editorExtensions }] = await Promise.all([
    import("@tiptap/vue-3"),
    import("@/lib/editor")
  ])
  const extensions = editorExtensions({ links: true })
  const safe = (html: string) => generateHTML(generateJSON(html, extensions), extensions)

  const cleaned: unknown[] = []
  for (const [index, character] of characters.entries()) {
    if (index % CHARACTERS_AT_ONCE === CHARACTERS_AT_ONCE - 1) {
      await new Promise((resolve) => setTimeout(resolve))
    }
    cleaned.push(
      hasSections(character)
        ? {
            ...character,
            sections: character.sections.map((section: { content?: unknown } | null) =>
              hasText(section) ? { ...section, content: safe(section.content) } : section
            )
          }
        : character
    )
  }
  return { ...(file as object), characters: cleaned }
}

function characterPart(field: PropertyKey | undefined): CharacterImportPart | undefined {
  if (["calendar", "birth", "death", "hiddenBirth", "hiddenDeath"].includes(String(field))) {
    return "dates"
  }
  return characterImportParts.find((part) => part === field)
}

export function characterImportProblem(
  issues: ImportIssue[],
  file: unknown
): CharacterImportProblem {
  const { format, characters } = (file ?? {}) as { format?: unknown; characters?: unknown }
  if (format === CALENDAR_EXPORT_FORMAT) return { code: "calendar_file" }

  const [first] = issues
  const [list, index, field, item, detail] = first?.path ?? []
  if (list === "version" && first?.code === "too_big") return { code: "newer_version" }
  if (list === "categories") return { code: "invalid_categories" }
  if (list === "calendars") return { code: "invalid_calendars" }
  if (list !== "characters") return { code: "not_characters_file" }
  if (typeof index !== "number") {
    return { code: first?.code === "too_big" ? "too_large" : "not_characters_file" }
  }

  const written = Array.isArray(characters) ? characters[index]?.name : undefined
  const name = typeof written === "string" ? written.trim() : ""
  const part = characterPart(field)
  return {
    code: "invalid_character",
    number: index + 1,
    ...(name && name.length <= CHARACTER_NAME_MAX && { name }),
    ...(part && { part }),
    ...(typeof item === "number" && { item: item + 1 }),
    ...(part === "sections" &&
      detail === "content" &&
      first?.code === "too_big" && { isTooLong: true }),
    more: issues.length - 1
  }
}

export async function readCharactersFile(file: File): Promise<CharactersFile> {
  if (file.size > CHARACTERS_ARCHIVE_MAX) throw fail("too_large")
  const isArchive = isZip(new Uint8Array(await file.slice(0, 4).arrayBuffer()))
  if (!isArchive && file.size > CHARACTERS_FILE_MAX) throw fail("too_large")

  const bytes = new Uint8Array(await file.arrayBuffer())
  const { text, images } = isArchive
    ? await unpack(bytes)
    : { text: new TextDecoder().decode(bytes), images: null }

  let written: unknown
  try {
    written = JSON.parse(text)
  } catch {
    throw fail("not_characters_file")
  }

  const { data, error } = charactersExportSchema.safeParse(await withSafeSections(written))
  if (error) throw new CharacterImportError(characterImportProblem(error.issues, written))
  if (images) return { data, images }
  return {
    data: {
      ...data,
      characters: data.characters.map((character) => ({ ...character, portrait: null }))
    },
    images: new Map()
  }
}

const REFUSALS: Record<string, WholeProblem> = {
  "characters.too_many_rows": "world_full",
  "categories.too_many_rows": "categories_full",
  "characters.unknown_target": "world_changed"
}

export function characterRefusal(issues: ValidationError[]): CharacterImportProblem {
  const [first] = issues
  return { code: (first && REFUSALS[`${first.path[0]}.${first.code}`]) ?? "unknown" }
}

export async function isReadablePortrait(image: Blob): Promise<boolean> {
  if (characterPortraitIssues(image).length) return false
  const { data: bitmap } = await tryCatch(createImageBitmap(image))
  bitmap?.close()
  return !!bitmap
}
