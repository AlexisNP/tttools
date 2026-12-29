import type { ImageIssue } from "@@/models/Image"

/** Columns of a world as the app reads it (`World`), for Supabase selects */
export const WORLD_FIELDS = `
  id,
  name,
  description,
  color,
  bannerPath:banner_path,
  scene,
  state,
  createdAt:created_at,
  updatedAt:updated_at,
  gmId:gm_id,
  moderation
`

const BANNER_ISSUE_MESSAGES: Record<ImageIssue["code"], string> = {
  missing: "Aucune image de bannière n'a été envoyée.",
  wrong_type: "La bannière doit être une image WebP, JPEG ou PNG.",
  too_large: "La bannière doit faire 3 Mo au plus."
}

/** A validation error (401) for a banner file the API refuses */
export function bannerIssuesError(issues: ImageIssue[]) {
  return fieldIssuesError(issues, BANNER_ISSUE_MESSAGES, "La bannière du monde n'est pas valide.")
}
