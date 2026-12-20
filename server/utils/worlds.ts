import type { SupabaseClient } from "@supabase/supabase-js"
import { WORLD_BANNER_BUCKET, type WorldBannerIssue } from "@@/models/World"

/** Columns of a world as the app reads it (`World`), for Supabase selects */
export const WORLD_FIELDS = `
  id,
  name,
  description,
  color,
  bannerPath:banner_path,
  state,
  createdAt:created_at,
  updatedAt:updated_at,
  gmId:gm_id,
  moderation
`

const BANNER_ISSUE_MESSAGES: Record<WorldBannerIssue["code"], string> = {
  missing: "Aucune image de bannière n'a été envoyée.",
  wrong_type: "La bannière doit être une image WebP, JPEG ou PNG.",
  too_large: "La bannière doit faire 3 Mo au plus."
}

/** A validation error (401) for a banner file the API refuses */
export function bannerIssuesError(issues: WorldBannerIssue[]) {
  return validationError(
    issues.map((issue) => ({
      path: [issue.field],
      code: issue.code,
      message: BANNER_ISSUE_MESSAGES[issue.code]
    })),
    "La bannière du monde n'est pas valide."
  )
}

/**
 * Deletes a world's banner files, all but `keep`. It lists the world's folder rather than
 * trusting `banner_path`: an earlier request that failed halfway may have left a file behind.
 * It runs as the caller, so the storage policies only let the world's GM list and delete; for
 * anyone else the folder looks empty. It never throws: a leftover file must not fail the
 * request that replaced or removed the banner.
 */
export async function removeWorldBanners(client: SupabaseClient, worldId: number, keep?: string) {
  const bucket = client.storage.from(WORLD_BANNER_BUCKET)
  const { data: files, error } = await bucket.list(String(worldId))
  if (error) {
    console.error(`World ${worldId}: could not list the banner files`, error.message)
    return
  }

  const paths = files.map((file) => `${worldId}/${file.name}`).filter((path) => path !== keep)
  if (!paths.length) return

  const { error: removeError } = await bucket.remove(paths)
  if (removeError) {
    console.error(`World ${worldId}: could not delete the banner files`, removeError.message)
  }
}
