import type { Calendar } from "@@/models/CalendarConfig"

/** How long the browser has to start a download before its file is let go */
const DOWNLOAD_URL_LIFETIME = 10_000

/** What to save of a calendar, and how */
export interface ExportCalendarOptions {
  format: CalendarExportFormat
  /** Whether hidden events, categories and moons go in the file (see `toCalendarExport`) */
  withPrivate: boolean
}

/** Has the browser download `blob` as `fileName` */
function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  // In the page, as Firefox only follows links that are
  document.body.append(link)
  link.click()
  link.remove()
  // Not at once: some browsers read the file after the click
  setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME)
}

/**
 * The calendar file zipped, alone in its archive under its own name. The zip library loads
 * here, the first time a GM asks for a zip.
 */
async function zipped(json: string, fileName: string): Promise<Blob> {
  const { strToU8, zipSync } = await import("fflate")
  const archive = zipSync({ [fileName]: strToU8(json) }, { level: 9 })
  return new Blob([archive as Uint8Array<ArrayBuffer>], { type: "application/zip" })
}

/**
 * Saves calendars to files, one at a time: the calendar as a JSON file (see
 * `toCalendarExport`), zipped or not, downloaded by the browser. The calendar must be loaded in
 * full, with its events, categories and moons.
 */
export function useCalendarExport() {
  /** The format of the file being made, if any */
  const exporting = ref<CalendarExportFormat | null>(null)

  /**
   * Downloads `calendar` as a file. Does nothing while another file is being made; rejects when
   * the file cannot be made (the caller says so).
   */
  async function exportCalendar(
    calendar: Calendar,
    { format, withPrivate }: ExportCalendarOptions
  ): Promise<void> {
    if (exporting.value) return
    exporting.value = format

    try {
      const now = new Date()
      // Indented: the file is meant to be read, and zipped it hardly weighs more
      const json = JSON.stringify(toCalendarExport(calendar, { withPrivate, now }), null, 2)
      const blob =
        format === "zip"
          ? await zipped(json, calendarExportFileName(calendar.name, now, "json"))
          : new Blob([json], { type: "application/json" })

      download(blob, calendarExportFileName(calendar.name, now, format))
    } finally {
      exporting.value = null
    }
  }

  return { exporting: readonly(exporting), exportCalendar }
}
