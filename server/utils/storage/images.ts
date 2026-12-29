import { randomUUID } from "node:crypto"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { H3Event } from "h3"
import {
  IMAGE_TYPES,
  isImageType,
  type ImageFile,
  type ImageIssue,
  type ImageType
} from "@@/models/Image"

export interface SentImage {
  data: Buffer
  type: ImageType
}

export async function readSentImage<Field extends string>(
  event: H3Event,
  field: Field,
  issuesOf: (file: ImageFile) => ImageIssue<Field>[],
  issuesError: (issues: ImageIssue<Field>[]) => Error
): Promise<SentImage> {
  const parts = await readMultipartFormData(event)
  const file = parts?.find((part) => part.name === field)
  const type = file?.type ?? ""
  const issues = issuesOf(file ? { type, size: file.data.length } : null)
  if (issues.length || !file || !isImageType(type)) throw issuesError(issues)
  return { data: file.data, type }
}

/**
 * Stores an image in the folder `id` of a bucket, under a new name, then lets `save` point the
 * row to it, then deletes the folder's other files. The storage policies let only the world's GM
 * store the file.
 */
export async function replaceImage<T>(
  client: SupabaseClient,
  bucketName: string,
  id: number,
  { data, type }: SentImage,
  save: (path: string) => Promise<T>
): Promise<T> {
  const bucket = client.storage.from(bucketName)
  const path = `${id}/${randomUUID()}.${IMAGE_TYPES[type]}`

  const { error } = await bucket.upload(path, data, { contentType: type, upsert: false })
  if (error) throw unknownError()

  let saved: T
  try {
    saved = await save(path)
  } catch {
    // The row was not changed: the new file would be left pointing nowhere
    await bucket.remove([path])
    throw unknownError()
  }

  await removeImages(client, bucketName, id, path)

  return saved
}

/**
 * Deletes the files of the folder `id` of a bucket, all but `keep`. It lists the folder rather
 * than trusting the stored path: an earlier request that failed halfway may have left a file
 * behind. It runs as the caller, so the storage policies only let the world's GM list and delete;
 * for anyone else the folder looks empty. It never throws: a leftover file must not fail the
 * request that replaced or removed the image.
 */
export async function removeImages(
  client: SupabaseClient,
  bucketName: string,
  id: number,
  keep?: string
) {
  const bucket = client.storage.from(bucketName)
  const { data: files, error } = await bucket.list(String(id))
  if (error) {
    console.error(`${bucketName}/${id}: could not list the files`, error.message)
    return
  }

  const paths = files.map((file) => `${id}/${file.name}`).filter((path) => path !== keep)
  if (!paths.length) return

  const { error: removeError } = await bucket.remove(paths)
  if (removeError) {
    console.error(`${bucketName}/${id}: could not delete the files`, removeError.message)
  }
}
