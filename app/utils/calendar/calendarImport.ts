import { mentionedIds } from "#shared/utils/mentions"
import type { CalendarImportIssue } from "./calendarExport"

/**
 * Largest file the import reads, zipped or not, and largest calendar file a zip may unpack
 * to: a calendar with as many events as it may have, each with a long description, is
 * about 3 MB
 */
export const CALENDAR_IMPORT_FILE_MAX = 10 * 1024 * 1024

/** Why a file cannot be imported, before its calendar is even looked at */
export type CalendarFileProblem = "not_calendar_file" | "too_large"

/** A file the import cannot read as a calendar file */
export class CalendarFileError extends Error {
  constructor(readonly problem: CalendarFileProblem) {
    super(`Calendar file refused: ${problem}`)
  }
}

/** The bytes every zip archive holding a file starts with: "PK", then 3 and 4 */
const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04]

/**
 * Whether bytes are a zip archive, by how they start: not by the file's name or type, which a
 * renamed file, or one dropped from some file managers, does not carry
 */
export function isZip(bytes: Uint8Array): boolean {
  return ZIP_SIGNATURE.every((byte, index) => bytes[index] === byte)
}

/**
 * The JSON a file holds: the file itself, or the one JSON file of a zip (as exports make them),
 * whatever the file's name.
 * Refuses a file too large to be a calendar, a zip that would unpack to one, and anything that
 * is not JSON. The zip library loads here, the first time a zip is imported.
 */
export async function readCalendarFile(file: File): Promise<unknown> {
  if (file.size > CALENDAR_IMPORT_FILE_MAX) throw new CalendarFileError("too_large")

  const bytes = new Uint8Array(await file.arrayBuffer())
  let text: string
  if (isZip(bytes)) {
    const { strFromU8, unzipSync } = await import("fflate")
    let entries: Record<string, Uint8Array>
    let tooLarge = false
    try {
      entries = unzipSync(bytes, {
        // Only JSON files, and none past the limit, which a small zip can unpack to
        filter: ({ name, originalSize }) => {
          if (!/\.json$/i.test(name)) return false
          if (originalSize > CALENDAR_IMPORT_FILE_MAX) tooLarge = true
          return !tooLarge
        }
      })
    } catch {
      throw new CalendarFileError("not_calendar_file")
    }
    if (tooLarge) throw new CalendarFileError("too_large")

    const json = Object.values(entries)
    if (json.length !== 1) throw new CalendarFileError("not_calendar_file")
    text = strFromU8(json[0]!)
  } else {
    // Like `file.text()`: UTF-8, a byte order mark left out
    text = new TextDecoder().decode(bytes)
  }

  try {
    return JSON.parse(text)
  } catch {
    throw new CalendarFileError("not_calendar_file")
  }
}

/**
 * The file with its events' descriptions rewritten through the event editor's schema: what the
 * editor cannot hold (scripts, event handlers, `javascript:` links, unknown tags) is dropped.
 * Descriptions are shown as HTML, and a file passed around could otherwise run a script in the
 * session of whoever imports it. The editor loads here.
 *
 * Anything else is left as is: the import checks the calendar afterwards.
 */
export async function withSafeDescriptions(file: unknown): Promise<unknown> {
  const events = (file as { calendar?: { events?: unknown } } | null)?.calendar?.events
  if (!Array.isArray(events)) return file

  const [{ generateHTML, generateJSON }, { default: StarterKit }] = await Promise.all([
    import("@tiptap/vue-3"),
    import("@tiptap/starter-kit")
  ])
  const hasMentions = events.some(
    (event) => typeof event?.description === "string" && mentionedIds(event.description).length
  )
  const mentions = hasMentions ? [(await import("@/lib/characterMention")).characterMention()] : []
  const extensions = [StarterKit, ...mentions]
  const safe = (html: string) => generateHTML(generateJSON(html, extensions), extensions)

  const calendar = (file as { calendar: object }).calendar
  return {
    ...(file as object),
    calendar: {
      ...calendar,
      events: events.map((event) =>
        typeof event?.description === "string" && event.description
          ? { ...event, description: safe(event.description) }
          : event
      )
    }
  }
}

/** Parts of a calendar an issue can point to, by its path's first key */
export const calendarImportSections = [
  "name",
  "today",
  "months",
  "weeks",
  "leapRules",
  "seasons",
  "eras",
  "categories",
  "moons",
  "events"
] as const
export type CalendarImportSection = (typeof calendarImportSections)[number]

/** What the import tells the user of a file it cannot import */
export type CalendarImportProblem =
  | { code: CalendarFileProblem | "newer_version" | "world_full" | "unknown" }
  | {
      code: "invalid_calendar"
      /** The first part of the calendar that is wrong, if the issue says which */
      section?: CalendarImportSection
      /** Its number in its list, from 1, for a month, an event… */
      number?: number
      /** The event's title, for an event */
      title?: string
      /** How many other issues there are */
      more: number
    }

/**
 * The problem to tell the user, from the issues `fromCalendarExport` (or the API) found in a
 * file: the file is not a calendar file, it was made by a newer app, the world has no room for
 * another calendar, or the first issue of its calendar, where it is. `file` is the file as read, to name the event at fault.
 */
export function calendarImportProblem(
  issues: CalendarImportIssue[],
  file: unknown
): CalendarImportProblem {
  // Envelope issues: the file says it is something else, or nothing
  const [first] = issues
  const [key] = first?.path ?? []
  if (first?.code === "too_many_rows") return { code: "world_full" }
  if (key === "version" && first?.code === "too_big") return { code: "newer_version" }
  if (!first || key === undefined || key === "format" || key === "calendar") {
    return { code: "not_calendar_file" }
  }

  // Calendar issues, from the import (paths in the calendar) or the API (the same paths)
  const [, index] = first.path
  const section: CalendarImportSection | undefined =
    key === "weekdays" || key === "weekStart"
      ? "weeks"
      : calendarImportSections.find((section) => section === key)
  const number = typeof index === "number" && section !== "weeks" ? index + 1 : undefined
  const events = (file as { calendar?: { events?: { title?: unknown }[] } } | null)?.calendar
    ?.events
  const title = section === "events" && number ? events?.[number - 1]?.title : undefined

  return {
    code: "invalid_calendar",
    ...(section && { section }),
    ...(number && { number }),
    ...(typeof title === "string" && title.trim() && { title: title.trim() }),
    more: issues.length - 1
  }
}
