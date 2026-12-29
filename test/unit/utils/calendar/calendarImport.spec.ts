import { describe, expect, it } from "vitest"
import { strToU8, zipSync } from "fflate"
import {
  CALENDAR_IMPORT_FILE_MAX,
  calendarImportProblem,
  isZip,
  readCalendarFile
} from "~/utils/calendar/calendarImport"

const json = { format: "leim-tools/calendar", calendar: { name: "Léïm" } }
const jsonFile = (content: string, name = "leim.json") =>
  new File([content], name, { type: "application/json" })
const zipFile = (files: Record<string, Uint8Array>, name = "leim.zip") =>
  new File([zipSync(files) as Uint8Array<ArrayBuffer>], name, { type: "application/zip" })
/** What `readCalendarFile` refuses a file for */
const refusal = (file: File) =>
  readCalendarFile(file).then(
    () => null,
    (error) => error.problem
  )

describe("isZip", () => {
  it("tells a zip by its first bytes", () => {
    expect(isZip(zipSync({ "leim.json": strToU8("{}") }))).toBe(true)
    expect(isZip(strToU8("PK broken"))).toBe(false)
    expect(isZip(strToU8("{}"))).toBe(false)
    expect(isZip(new Uint8Array())).toBe(false)
  })
})

describe("readCalendarFile", () => {
  it("reads a JSON file", async () => {
    expect(await readCalendarFile(jsonFile(JSON.stringify(json)))).toEqual(json)
  })

  it("reads the one JSON file of a zip, whatever else it holds", async () => {
    const file = zipFile({
      "leim-2026-12-06.json": strToU8(JSON.stringify(json)),
      "readme.txt": strToU8("Hello")
    })
    expect(await readCalendarFile(file)).toEqual(json)
  })

  it("reads a file by what it holds, not by its name or type", async () => {
    const zip = zipSync({ "leim.json": strToU8(JSON.stringify(json)) }) as Uint8Array<ArrayBuffer>
    expect(await readCalendarFile(new File([zip], "4f1c2e0a"))).toEqual(json)
    expect(await readCalendarFile(jsonFile(JSON.stringify(json), "leim.zip"))).toEqual(json)
    // Some editors save JSON with a byte order mark
    expect(await readCalendarFile(jsonFile(`\uFEFF${JSON.stringify(json)}`))).toEqual(json)
  })

  it("refuses what is not JSON, and zips without exactly one JSON file", async () => {
    expect(await refusal(jsonFile("{ calendar"))).toBe("not_calendar_file")
    expect(await refusal(jsonFile("PK broken", "leim.zip"))).toBe("not_calendar_file")
    expect(await refusal(zipFile({ "readme.txt": strToU8("Hello") }))).toBe("not_calendar_file")
    expect(await refusal(zipFile({ "a.json": strToU8("{}"), "b.json": strToU8("{}") }))).toBe(
      "not_calendar_file"
    )
  })

  it("refuses a file too large to be a calendar, zipped or once unzipped", async () => {
    const large = new Uint8Array(CALENDAR_IMPORT_FILE_MAX + 1)
    expect(await refusal(new File([large], "leim.json"))).toBe("too_large")
    // Zeros zip to almost nothing
    expect(await refusal(zipFile({ "leim.json": large }))).toBe("too_large")
  })
})

describe("calendarImportProblem", () => {
  const file = { calendar: { events: [{ title: "Founding" }, { title: " Harvest " }, {}] } }
  const issue = (...path: PropertyKey[]) => ({ path, code: "custom", message: "" })

  it("tells a file that is not a calendar file, or one made by a newer app", () => {
    expect(calendarImportProblem([issue()], null)).toEqual({ code: "not_calendar_file" })
    expect(calendarImportProblem([issue("format")], file)).toEqual({ code: "not_calendar_file" })
    expect(calendarImportProblem([issue("calendar")], file)).toEqual({
      code: "not_calendar_file"
    })
    expect(
      calendarImportProblem([{ path: ["version"], code: "too_big", message: "" }], file)
    ).toEqual({ code: "newer_version" })
  })

  it("tells a world without room for another calendar", () => {
    expect(calendarImportProblem([{ path: [], code: "too_many_rows", message: "" }], file)).toEqual(
      { code: "world_full" }
    )
  })

  it("points to the first problem of the calendar, numbered from 1, and counts the others", () => {
    expect(calendarImportProblem([issue("months", 2, "days"), issue("name")], file)).toEqual({
      code: "invalid_calendar",
      section: "months",
      number: 3,
      more: 1
    })
    expect(calendarImportProblem([issue("weekStart")], file)).toEqual({
      code: "invalid_calendar",
      section: "weeks",
      more: 0
    })
    expect(calendarImportProblem([issue("events")], file)).toEqual({
      code: "invalid_calendar",
      section: "events",
      more: 0
    })
    expect(calendarImportProblem([issue("worldId")], file)).toEqual({
      code: "invalid_calendar",
      more: 0
    })
  })

  it("names the event at fault by its title, when it has one", () => {
    expect(calendarImportProblem([issue("events", 1, "startDate")], file)).toMatchObject({
      section: "events",
      number: 2,
      title: "Harvest"
    })
    expect(calendarImportProblem([issue("events", 2, "title")], file)).not.toHaveProperty("title")
  })
})
