import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { unzipSync, strFromU8 } from "fflate"
import { defineComponent, h } from "vue"
import { CALENDAR_EXPORT_FORMAT } from "@@/models/CalendarExport"
import type { Calendar } from "@@/models/CalendarConfig"
import { calendar } from "../fixtures"
import { spyDownloads, type Download } from "../helpers"

/** The composable, set up in a component as pages use it */
async function setup() {
  let api!: ReturnType<typeof useCalendarExport>
  await mountSuspended(
    defineComponent({
      setup() {
        api = useCalendarExport()
        return () => h("div")
      }
    })
  )
  return api
}

/** The files the browser was asked to download */
let downloads: Download[] = []

/** The fixture calendar as the calendar page loads it: in full, moons included */
const full = (overrides: Partial<Calendar> = {}) => calendar({ moons: [], ...overrides })

beforeEach(() => {
  downloads = spyDownloads()
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 6, 10, 30) })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("useCalendarExport", () => {
  it("downloads the calendar as a JSON file named after it and the day", async () => {
    const { exportCalendar, exporting } = await setup()

    await exportCalendar(full(), { format: "json", withPrivate: true })

    expect(exporting.value).toBeNull()
    expect(downloads.map(({ name }) => name)).toEqual(["test-calendar-2026-12-06.json"])
    expect(downloads[0]!.blob.type).toBe("application/json")
    const file = JSON.parse(await downloads[0]!.blob.text())
    expect(file).toMatchObject({
      format: CALENDAR_EXPORT_FORMAT,
      calendar: { name: "Test calendar" }
    })
    expect(file.calendar.events).toHaveLength(5)
    expect(document.querySelector("a[download]")).toBeNull()
  })

  it("leaves private content out when asked", async () => {
    const { exportCalendar } = await setup()

    await exportCalendar(full(), { format: "json", withPrivate: false })

    const file = JSON.parse(await downloads[0]!.blob.text())
    expect(file.calendar.events.map(({ title }: { title: string }) => title)).not.toContain(
      "Ancient times"
    )
  })

  it("zips the same file, alone in its archive", async () => {
    const { exportCalendar, exporting } = await setup()

    const done = exportCalendar(full({ name: "Calendrier de Léïm" }), {
      format: "zip",
      withPrivate: true
    })
    expect(exporting.value).toBe("zip")
    await done

    expect(downloads.map(({ name }) => name)).toEqual(["calendrier-de-leim-2026-12-06.zip"])
    expect(downloads[0]!.blob.type).toBe("application/zip")
    const files = unzipSync(new Uint8Array(await downloads[0]!.blob.arrayBuffer()))
    expect(Object.keys(files)).toEqual(["calendrier-de-leim-2026-12-06.json"])
    const file = JSON.parse(strFromU8(files["calendrier-de-leim-2026-12-06.json"]!))
    expect(file.calendar.name).toBe("Calendrier de Léïm")
  })

  it("makes one file at a time", async () => {
    const { exportCalendar } = await setup()

    await Promise.all([
      exportCalendar(full(), { format: "zip", withPrivate: true }),
      exportCalendar(full(), { format: "json", withPrivate: true })
    ])

    expect(downloads.map(({ name }) => name)).toEqual(["test-calendar-2026-12-06.zip"])
  })

  it("reads a calendar given by id, or loaded without its events, in full first", async () => {
    const { exportCalendar } = await setup()
    registerEndpoint("/api/calendars/query", (event) => {
      const { id, full: isFull } = Object.fromEntries(new URL(event.path, "http://x").searchParams)
      return { data: id === "42" && isFull === "true" ? full({ name: "Read again" }) : null }
    })

    await exportCalendar(42, { format: "json", withPrivate: true })
    await exportCalendar(calendar({ events: undefined as never }), {
      format: "json",
      withPrivate: true
    })

    expect(downloads.map(({ name }) => name)).toEqual([
      "read-again-2026-12-06.json",
      "read-again-2026-12-06.json"
    ])
    expect(JSON.parse(await downloads[0]!.blob.text()).calendar.events).toHaveLength(5)
  })

  it("rejects when the file cannot be made, ready for the next one", async () => {
    const { exportCalendar, exporting } = await setup()
    registerEndpoint("/api/calendars/query", () => ({ data: null }))

    await expect(exportCalendar(42, { format: "json", withPrivate: true })).rejects.toThrow()
    expect(exporting.value).toBeNull()
    expect(downloads).toEqual([])
  })
})
