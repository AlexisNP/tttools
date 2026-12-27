import {
  ANNOUNCEMENT_HOURS,
  announcementIssues,
  type AnnouncementIssue,
  type AnnouncementRequest
} from "@@/models/Announcement"

export const UNTIL_REMOVED = "none"
export const ANNOUNCEMENT_DURATIONS = [
  ...ANNOUNCEMENT_HOURS.map((hours) => `${hours}` as const),
  UNTIL_REMOVED
] as const
export type AnnouncementDuration = (typeof ANNOUNCEMENT_DURATIONS)[number]

export interface FormAnnouncement {
  textFr: string
  textEn: string
  duration: AnnouncementDuration
}

export function toFormAnnouncement(): FormAnnouncement {
  return { textFr: "", textEn: "", duration: "3" }
}

export function toAnnouncementRequest(form: FormAnnouncement): AnnouncementRequest {
  return {
    textFr: form.textFr,
    textEn: form.textEn,
    hours: form.duration === UNTIL_REMOVED ? null : Number(form.duration)
  }
}

export function formAnnouncementIssues(form: FormAnnouncement): AnnouncementIssue[] {
  return announcementIssues(form)
}
