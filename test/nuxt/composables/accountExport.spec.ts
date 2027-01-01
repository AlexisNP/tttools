import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { strFromU8, unzipSync } from "fflate"
import { createError, getQuery } from "h3"
import { defineComponent, h } from "vue"
import type { AccountExport } from "@@/models/Account"
import { CALENDAR_EXPORT_FORMAT } from "@@/models/CalendarExport"
import type { Character } from "@@/models/Characters"
import { calendar } from "../fixtures"
import { spyDownloads, type Download } from "../helpers"

const STORAGE = "http://supabase.test/storage/v1/object/public/"

async function setup() {
  let api!: ReturnType<typeof useAccountExport>
  await mountSuspended(
    defineComponent({
      setup() {
        api = useAccountExport()
        return () => h("div")
      }
    })
  )
  return api
}

const account = {
  account: { email: "gm@example.com" },
  signInHistory: [{ action: "login", ip: "192.0.2.1" }],
  worlds: [
    {
      id: 3,
      name: "Leïm",
      banner_path: "3/0b0e.webp",
      calendars: [
        { id: 41, name: "Test calendar" },
        { id: 42, name: "Test calendar" }
      ],
      characters: [{ id: 9 }, { id: 10 }]
    },
    { id: 4, name: "Empty", banner_path: null, calendars: [], characters: [] }
  ]
} satisfies AccountExport & { signInHistory: unknown }

const CALENDARS = [
  "calendars/41-test-calendar-2026-12-22.json",
  "calendars/42-test-calendar-2026-12-22.json"
]

const CHARACTERS = "characters/3-leim-2026-12-22.zip"

const character = (id: number, name: string, extra: Partial<Character> = {}): Character => ({
  id,
  shortId: `c${id}`,
  name,
  hidden: false,
  calendarId: null,
  sections: [],
  relationships: [],
  categories: [],
  ...extra
})
const cast = () => [
  character(9, "Mira", {
    hidden: true,
    portraitPath: "9/7c1d.png",
    calendarId: 41,
    birth: { day: 1, month: 0, year: 3 },
    sections: [{ id: 1, title: "Secrets", content: "<p>She sank it.</p>", hidden: true }]
  }),
  character(10, "Joss")
]

let characterAnswer: () => unknown
let asked: object[] = []
let downloads: Download[] = []
let unreadable: number[] = []
let imageStatus = 200

async function files() {
  return unzipSync(new Uint8Array(await downloads[0]!.blob.arrayBuffer()))
}

beforeEach(() => {
  downloads = spyDownloads()
  unreadable = []
  imageStatus = 200
  asked = []
  characterAnswer = () => ({ data: cast() })
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 22, 10, 30) })

  registerEndpoint("/api/account/export", () => account)
  registerEndpoint("/api/characters/query", (event) => {
    asked.push(getQuery(event))
    return characterAnswer()
  })
  registerEndpoint("/api/calendars/query", (event) => {
    if (getQuery(event).worldId) return { data: [calendar({ id: 41 })] }
    const id = Number(new URL(event.path, "http://x").searchParams.get("id"))
    return { data: unreadable.includes(id) ? null : calendar({ id, moons: [] }) }
  })
  const appFetch = globalThis.fetch
  vi.spyOn(globalThis, "fetch").mockImplementation((input, init) =>
    String(input).startsWith(STORAGE)
      ? Promise.resolve(new Response(new Uint8Array([1, 2, 3]), { status: imageStatus }))
      : appFetch(input, init)
  )
})

afterEach(async () => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  await useNuxtApp().$i18n.setLocale("en")
})

describe("useAccountExport", () => {
  it("downloads the data, the calendars, the characters and the banners in one archive", async () => {
    const { exportAccount, exporting } = await setup()

    const done = exportAccount()
    expect(exporting.value).toBe(true)
    expect(await done).toEqual({ skipped: [] })
    expect(exporting.value).toBe(false)

    expect(downloads.map(({ name }) => name)).toEqual(["tttools-data-2026-12-22.zip"])
    expect(downloads[0]!.blob.type).toBe("application/zip")
    const archive = await files()
    expect(Object.keys(archive).sort()).toEqual(
      ["README.txt", "banners/3.webp", ...CALENDARS, CHARACTERS, "data.json"].sort()
    )
    expect(JSON.parse(strFromU8(archive["data.json"]!))).toEqual(account)
    expect([...archive["banners/3.webp"]!]).toEqual([1, 2, 3])
    expect(fetch).toHaveBeenCalledWith(`${STORAGE}world-banners/3/0b0e.webp`)
    expect(fetch).toHaveBeenCalledWith(`${STORAGE}character-portraits/9/7c1d.png`)
  })

  it("saves each calendar as a file to import, private events included", async () => {
    const { exportAccount } = await setup()
    await exportAccount()

    const file = JSON.parse(strFromU8((await files())[CALENDARS[0]!]!))
    expect(file.format).toBe(CALENDAR_EXPORT_FORMAT)
    expect(file.calendar.events.map(({ title }: { title: string }) => title)).toContain(
      "Ancient times"
    )
    expect(fromCalendarExport(file, 1).success).toBe(true)
  })

  it("saves the characters of each world as a file to import, with everything private", async () => {
    const { exportAccount } = await setup()
    await exportAccount()

    expect(asked).toEqual([{ worldId: "3", full: "true" }])
    const bytes = (await files())[CHARACTERS]! as Uint8Array<ArrayBuffer>
    const { data, images } = await readCharactersFile(new File([bytes], "cast.zip"))
    expect(data.characters).toMatchObject([
      {
        name: "Mira",
        hidden: true,
        birth: { day: 1, month: 0, year: 3 },
        portrait: "portraits/1.png",
        sections: [{ title: "Secrets", content: "<p>She sank it.</p>", hidden: true }]
      },
      { name: "Joss", portrait: null }
    ])
    expect(images.get("portraits/1.png")!.size).toBe(3)
  })

  it("leaves out the characters it cannot read, and says so", async () => {
    const { exportAccount } = await setup()
    for (const answer of [
      () => ({ data: [] }),
      () => {
        throw createError({ statusCode: 500 })
      }
    ]) {
      characterAnswer = answer
      downloads.length = 0
      expect(await exportAccount()).toEqual({ skipped: [CHARACTERS] })
      expect(Object.keys(await files())).not.toContain(CHARACTERS)
    }
  })

  it("explains the files in the reader's language", async () => {
    const { exportAccount } = await setup()
    await exportAccount()
    expect(strFromU8((await files())["README.txt"]!)).toMatch(
      /^This is everything TTTools stores about you, as of Dec 22, 2026/
    )

    downloads.length = 0
    await useNuxtApp().$i18n.setLocale("fr")
    await exportAccount()
    const readme = strFromU8((await files())["README.txt"]!)
    expect(readme).toMatch(/^Voici tout ce que TTTools conserve sur vous, au 22 déc. 2026/)
    expect(readme.split("\n")).toHaveLength(6)
  })

  it("still downloads the rest when a calendar or an image cannot be read, and says which", async () => {
    const { exportAccount } = await setup()
    unreadable = [42]
    imageStatus = 404

    expect(await exportAccount()).toEqual({
      skipped: [CALENDARS[1], `${CHARACTERS} (portrait: Mira)`, "banners/3.webp"]
    })
    expect(Object.keys(await files()).sort()).toEqual([
      "README.txt",
      CALENDARS[0],
      CHARACTERS,
      "data.json"
    ])
  })

  it("makes one archive at a time", async () => {
    const { exportAccount } = await setup()
    await Promise.all([exportAccount(), exportAccount()])
    expect(downloads).toHaveLength(1)
  })

  it("rejects and downloads nothing when the data cannot be read, ready for the next try", async () => {
    const { exportAccount, exporting } = await setup()
    registerEndpoint("/api/account/export", () => {
      throw createError({ statusCode: 500 })
    })

    await expect(exportAccount()).rejects.toThrow()
    expect(exporting.value).toBe(false)
    expect(downloads).toEqual([])
  })
})
