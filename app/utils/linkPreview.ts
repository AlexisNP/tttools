import type { RPGDate } from "@@/models/Date"
import type { WorldScene } from "@@/models/World"

const DATE_KEYS = ["day", "month", "year"] as const

export function landscapePath(scene: WorldScene | undefined): string {
  return `/images/previews/${scene ?? "pines"}.png`
}

export function previewText(dateTitle: string, authorName: string | null | undefined): string {
  return [dateTitle, authorName].filter(Boolean).join(" · ")
}

export function previewPath(path: string, date: RPGDate | undefined): string {
  if (!date) return path
  const query = new URLSearchParams(DATE_KEYS.map((key) => [key, String(date[key])]))
  return `${path}?${query}`
}
