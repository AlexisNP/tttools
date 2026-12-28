import { isYearOnly } from "@@/models/Characters"
import type { RPGDate } from "@@/models/Date"
import type {
  ReportDetail,
  ReportDetailCalendar,
  ReportDetailCharacter,
  ReportDetailEvent,
  ReportDetailWorld,
  ReportOnItem,
  ReportSnapshot
} from "@@/models/Moderation"

export function detailWorld(detail: ReportDetail): ReportDetailWorld | null {
  if (!detail.item) return null
  if (detail.target === "world") return detail.item as ReportDetailWorld
  if (detail.target === "calendar") return (detail.item as ReportDetailCalendar).world
  if (detail.target === "character") return (detail.item as ReportDetailCharacter).world
  return (detail.item as ReportDetailEvent).calendar?.world ?? null
}

export function detailCalendar(detail: ReportDetail): ReportDetailCalendar | null {
  if (!detail.item || detail.target === "world" || detail.target === "character") return null
  if (detail.target === "calendar") return detail.item as ReportDetailCalendar
  return (detail.item as ReportDetailEvent).calendar
}

export function snapshotName(snapshot: ReportSnapshot | undefined): string | undefined {
  return snapshot?.title ?? snapshot?.name
}

export function firstReport(detail: ReportDetail): ReportOnItem | undefined {
  return detail.reports.at(-1)
}

export function detailName(detail: ReportDetail): string | undefined {
  if (detail.item) {
    return "title" in detail.item ? detail.item.title : detail.item.name
  }
  return snapshotName(detail.reports[0]?.snapshot)
}

export function changedSince(detail: ReportDetail, iso: string | undefined): boolean {
  const updatedAt = detail.item?.updatedAt
  if (!updatedAt || !iso) return false
  return new Date(updatedAt).getTime() > new Date(iso).getTime()
}

export function characterBareDate(
  date: RPGDate,
  months: { name: string; position: number }[] | undefined
): string {
  return isYearOnly(date) || !months?.length ? String(date.year) : bareDate(date, months)
}

export function bareDate(date: RPGDate, months: { name: string; position: number }[] = []): string {
  const sorted = [...months].sort((a, b) => a.position - b.position)
  return `${date.day} ${sorted[date.month]?.name ?? "?"} ${date.year}`
}
