import { exportFileName } from "~/utils/browser/exportFile"

export function accountExportFileName(now: Date): string {
  return exportFileName("tttools-data", now, "zip", "tttools-data")
}

export function accountCalendarPath(id: number, name: string, now: Date): string {
  return `calendars/${id}-${exportFileName(name, now, "json", "calendar")}`
}

export function accountBannerPath(worldId: number, storedPath: string): string {
  return `banners/${worldId}.${storedPath.split(".").pop()}`
}

export function accountCharactersPath(worldId: number, name: string, now: Date): string {
  return `characters/${worldId}-${exportFileName(name, now, "zip", "world")}`
}
