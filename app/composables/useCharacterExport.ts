import type { Zippable } from "fflate"
import type { Calendar } from "@@/models/CalendarConfig"
import { CHARACTERS_ARCHIVE_MAX, CHARACTERS_FILE_MAX } from "@@/models/CharacterExport"
import { CHARACTER_PORTRAIT_BUCKET, type Character } from "@@/models/Characters"
import type { World } from "@@/models/World"

const PORTRAITS_AT_ONCE = 4

export interface ExportCharactersOptions {
  format: ExportFormat
  withPrivate: boolean
}

export interface CharactersArchive {
  files: Zippable
  skipped: string[]
}

export async function charactersArchive(
  characters: Character[],
  world: ExportWorld,
  { withPrivate, now, readImage }: { withPrivate: boolean; now: Date; readImage: ReadStoredImage }
): Promise<CharactersArchive> {
  const { strToU8 } = await import("fflate")
  const images = new Map<number, Uint8Array>()
  const skipped: string[] = []
  const pictured = exportedCharacters(characters, world, withPrivate).filter(
    ({ portraitPath }) => portraitPath
  )

  await severalAtOnce(pictured, PORTRAITS_AT_ONCE, async ({ id, name, portraitPath }) => {
    const { data } = await tryCatch(readImage(CHARACTER_PORTRAIT_BUCKET, portraitPath!))
    if (data) images.set(id, data)
    else skipped.push(name)
  })

  const files: Zippable = {}
  const portraits = new Map<number, string>()
  for (const { id, portraitPath } of pictured) {
    const image = images.get(id)
    if (!image) continue
    const path = `portraits/${portraits.size + 1}.${portraitPath!.split(".").pop()}`
    portraits.set(id, path)
    files[path] = [image, { level: 0 }]
  }

  const file = toCharactersExport(characters, world, { withPrivate, now, portraits })
  return {
    files: { "characters.json": strToU8(JSON.stringify(file, null, 2)), ...files },
    skipped
  }
}

export async function readCharactersWorld(
  worldId: number
): Promise<{ characters: Character[]; calendars: Calendar[] }> {
  const [characters, calendars] = await Promise.all([
    $fetch<{ data: Character[] }>("/api/characters/query", { query: { worldId, full: true } }),
    $fetch<{ data: Calendar[] }>("/api/calendars/query", { query: { worldId } })
  ])
  return { characters: characters.data, calendars: calendars.data }
}

export function useCharacterExport() {
  const { t } = useI18n()
  const readImage = useStoredImage()
  const exporting = ref<ExportFormat | null>(null)

  async function exportCharacters(
    world: Pick<World, "id" | "name">,
    ids: number[],
    { format, withPrivate }: ExportCharactersOptions
  ): Promise<{ skipped: string[]; isTooLarge: boolean }> {
    if (exporting.value) return { skipped: [], isTooLarge: false }
    exporting.value = format

    try {
      const now = new Date()
      const stored = await readCharactersWorld(world.id!)
      const chosen = new Set(ids)
      const characters = stored.characters.filter(({ id }) => chosen.has(id))
      if (!exportedCharacters(characters, stored, withPrivate).length) {
        throw new Error("There is no character to export")
      }

      const name =
        ids.length === 1 ? characters[0]!.name : `${world.name} ${t("entity.character.namePlural")}`
      const fileName = exportFileName(name, now, format, "characters")

      if (format === "json") {
        const file = toCharactersExport(characters, stored, { withPrivate, now })
        const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" })
        download(blob, fileName)
        return { skipped: [], isTooLarge: blob.size > CHARACTERS_FILE_MAX }
      }

      const [{ files, skipped }, { zipSync }] = await Promise.all([
        charactersArchive(characters, stored, { withPrivate, now, readImage }),
        import("fflate")
      ])
      const archive = zipSync(files, { level: 9 })
      download(
        new Blob([archive as Uint8Array<ArrayBuffer>], { type: "application/zip" }),
        fileName
      )
      const text = files["characters.json"] as Uint8Array
      return {
        skipped,
        isTooLarge:
          text.byteLength > CHARACTERS_FILE_MAX || archive.byteLength > CHARACTERS_ARCHIVE_MAX
      }
    } finally {
      exporting.value = null
    }
  }

  return { exporting: readonly(exporting), exportCharacters }
}
