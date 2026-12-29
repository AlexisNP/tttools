/** Types a stored image may have, and the file extension each gets */
export const IMAGE_TYPES = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png"
} as const

export type ImageType = keyof typeof IMAGE_TYPES

export interface ImageIssue<Field extends string = string> {
  code: "missing" | "wrong_type" | "too_large"
  field: Field
}

export type ImageFile = { type: string; size: number } | null | undefined

/** Whether a MIME type is one a stored image may have */
export function isImageType(type: string): type is ImageType {
  return Object.hasOwn(IMAGE_TYPES, type)
}

/**
 * What keeps a file from being stored: none sent (or an empty one), a type other than WebP, JPEG
 * or PNG, or a size over `maxBytes`. The API checks the file it receives, and the form the image
 * it has shrunk, so both refuse the same files.
 */
export function imageIssues<Field extends string>(
  file: ImageFile,
  field: Field,
  maxBytes: number
): ImageIssue<Field>[] {
  if (!file || file.size === 0) return [{ code: "missing", field }]

  const issues: ImageIssue<Field>[] = []
  if (!isImageType(file.type)) issues.push({ code: "wrong_type", field })
  if (file.size > maxBytes) issues.push({ code: "too_large", field })
  return issues
}
