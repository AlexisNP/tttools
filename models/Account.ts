import type { AccountBan } from "./Moderation"
import type { OwnProfile } from "./Profile"

export const SUPPORT_EMAIL = "rpg@alexcreates.fr"

export interface AccountDeletion {
  requestedAt: string
  dueAt: string
}

export interface AccountCounts {
  worlds: number
  calendars: number
  events: number
  characters: number
  banners: number
  portraits: number
}

export interface AccountOverview extends AccountCounts {
  deletionDays: number
  deletion: AccountDeletion | null
  ban: AccountBan | null
  profile: OwnProfile
}

export interface AccountExportWorld {
  id: number
  name: string
  banner_path: string | null
  calendars: { id: number; name: string }[]
  characters: { id: number; portrait_path: string | null }[]
}

export interface AccountExport {
  account: { email: string | null }
  worlds: AccountExportWorld[]
}
