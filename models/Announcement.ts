import { z } from "zod"
import { richTextLength } from "./Moderation"

export const ANNOUNCEMENT_TEXT_MAX = 160
export const ANNOUNCEMENT_HTML_MAX = 4000
export const ANNOUNCEMENT_HOURS = [1, 3, 24, 72, 168] as const
export const ANNOUNCEMENT_HOURS_MAX = 168
export const ANNOUNCEMENT_ROLES = ["admin", "sa"] as const

export interface Announcement {
  id: number
  textFr: string
  textEn: string
  publishedAt: string
  endsAt: string | null
}

export const announcementSchema = z.object({
  textFr: z.string(),
  textEn: z.string(),
  hours: z.number().int().min(1).max(ANNOUNCEMENT_HOURS_MAX).nullable()
})
export type AnnouncementRequest = z.infer<typeof announcementSchema>

export interface AnnouncementIssue {
  code: "text_required" | "too_long"
  field: "textFr" | "textEn"
}

export function announcementIssues(
  request: Pick<AnnouncementRequest, "textFr" | "textEn">
): AnnouncementIssue[] {
  return (["textFr", "textEn"] as const).flatMap((field): AnnouncementIssue[] => {
    const html = request[field]
    const length = richTextLength(html)
    if (length === 0) return [{ code: "text_required", field }]
    if (length > ANNOUNCEMENT_TEXT_MAX || html.length > ANNOUNCEMENT_HTML_MAX)
      return [{ code: "too_long", field }]
    return []
  })
}

export function canAnnounce(role: string | null | undefined): boolean {
  return (ANNOUNCEMENT_ROLES as readonly string[]).includes(role ?? "")
}
