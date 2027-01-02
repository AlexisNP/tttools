export const exportFormats = ["json", "zip"] as const
export type ExportFormat = (typeof exportFormats)[number]

/** Longest name a file name keeps, so that it stays readable in a file list */
const FILE_NAME_MAX = 60

/**
 * A file's name: the name of what it holds in lowercase letters, digits and dashes, then the
 * day the file is made (`calendrier-de-leim-2026-12-06.json`). Accents and spaces go, as some
 * systems and mail clients mangle them; a name with no such letters left gives `fallback`.
 */
export function exportFileName(
  name: string,
  now: Date,
  format: ExportFormat | "png",
  fallback: string
): string {
  const slug =
    name
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, FILE_NAME_MAX)
      .replace(/^-+|-+$/g, "") || fallback
  const pad = (value: number) => String(value).padStart(2, "0")
  const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`

  return `${slug}-${day}.${format}`
}

/** The bytes every zip archive holding a file starts with: "PK", then 3 and 4 */
const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04]

/**
 * Whether bytes are a zip archive, by how they start: not by the file's name or type, which a
 * renamed file, or one dropped from some file managers, does not carry
 */
export function isZip(bytes: Uint8Array): boolean {
  return ZIP_SIGNATURE.every((byte, index) => bytes[index] === byte)
}
