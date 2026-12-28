import { z } from "zod"
import type { Calendar } from "./CalendarConfig"
import type { Character } from "./Characters"

export const PROFILE_NAME_MIN = 2
export const PROFILE_NAME_MAX = 40

export const PROFILE_CHARACTERS = 3

export interface OwnProfile {
  name: string | null
  nameRemoved: boolean
  isPublic: boolean
}

export type ProfileCalendar = Pick<
  Calendar,
  "id" | "shortId" | "name" | "color" | "isMain" | "createdAt" | "eventNb"
>

export interface ProfileWorld {
  id: number
  name: string
  description: string | null
  calendars: ProfileCalendar[]
  characters: Character[]
  characterNb: number
}

export interface PublicProfile {
  id: string
  name: string | null
  worlds: ProfileWorld[]
}

export const profileSchema = z.object({ name: z.string().nullable() })
export type ProfileRequest = z.infer<typeof profileSchema>

export interface ProfileIssue {
  code: "name_length" | "name_at" | "name_removed"
  field: "name"
}

export function toProfileName(value: string | null | undefined): string | null {
  const name = (value ?? "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .replace(/\p{C}/gu, "")
    .replace(/ +/g, " ")
    .trim()
  return name || null
}

export function profileIssues(name: string | null): ProfileIssue[] {
  if (name === null) return []
  if (name.includes("@")) return [{ code: "name_at", field: "name" }]
  const length = [...name].length
  if (length < PROFILE_NAME_MIN || length > PROFILE_NAME_MAX)
    return [{ code: "name_length", field: "name" }]
  return []
}
