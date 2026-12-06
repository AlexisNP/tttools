import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { unzipSync, strFromU8 } from "fflate"
import { defineComponent, h } from "vue"
import { CALENDAR_EXPORT_FORMAT } from "@@/models/CalendarExport"
import { calendar } from "../fixtures"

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

/** The files the browser was asked to download: name and content */
let downloads: { name: string; blob: Blob }[] = []

beforeEach(() => {
  downloads = []
  const blobs = new Map<string, Blob>()
  vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
    const url = `blob:test/${blobs.size}`
    blobs.set(url, blob as Blob)
    return url
  })
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {})
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
    // The link clicked, as Vitest records it for the call
    const link = click.mock.contexts.at(-1) as HTMLAnchorElement
    // Only links in the page download, in Firefox
    expect(link.isConnected).toBe(true)
    downloads.push({ name: link.download, blob: blobs.get(link.getAttribute("href")!)! })
  })
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 6, 10, 30) })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("useCalendarExport", () => {
  it("downloads the calendar as a JSON file named after it and the day", async () => {
    const { exportCalendar, exporting } = await setup()

    await exportCalendar(calendar(), { format: "json", withPrivate: true })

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

    await exportCalendar(calendar(), { format: "json", withPrivate: false })

    const file = JSON.parse(await downloads[0]!.blob.text())
    expect(file.calendar.events.map(({ title }: { title: string }) => title)).not.toContain(
      "Ancient times"
    )
  })

  it("zips the same file, alone in its archive", async () => {
    const { exportCalendar, exporting } = await setup()

    const done = exportCalendar(calendar({ name: "Calendrier de Léïm" }), {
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
      exportCalendar(calendar(), { format: "zip", withPrivate: true }),
      exportCalendar(calendar(), { format: "json", withPrivate: true })
    ])

    expect(downloads.map(({ name }) => name)).toEqual(["test-calendar-2026-12-06.zip"])
  })

  it("rejects when the file cannot be made, ready for the next one", async () => {
    const { exportCalendar, exporting } = await setup()

    await expect(
      exportCalendar(calendar({ events: undefined as never }), {
        format: "json",
        withPrivate: true
      })
    ).rejects.toThrow()
    expect(exporting.value).toBeNull()
    expect(downloads).toEqual([])
  })
})
