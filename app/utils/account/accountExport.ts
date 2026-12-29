import { calendarExportFileName } from "~/utils/calendar/calendarExport"

export function accountExportFileName(now: Date): string {
  return calendarExportFileName("tttools-data", now, "zip")
}

export function accountCalendarPath(id: number, name: string, now: Date): string {
  return `calendars/${id}-${calendarExportFileName(name, now, "json")}`
}

export function accountBannerPath(worldId: number, storedPath: string): string {
  return `banners/${worldId}.${storedPath.split(".").pop()}`
}

export function accountPortraitPath(characterId: number, storedPath: string): string {
  return `portraits/${characterId}.${storedPath.split(".").pop()}`
}
