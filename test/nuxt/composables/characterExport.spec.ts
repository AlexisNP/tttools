import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { strFromU8, unzipSync } from "fflate"
import { getQuery } from "h3"
import { defineComponent, h } from "vue"
import { CHARACTERS_FILE_MAX, type CharactersExport } from "@@/models/CharacterExport"
import type { Character } from "@@/models/Characters"
import { calendar } from "../fixtures"
import { spyDownloads, type Download } from "../helpers"

const STORAGE = "http://supabase.test/storage/v1/object/public/character-portraits/"
const world = { id: 7, name: "La Côte brisée" }

async function setup() {
  let api!: ReturnType<typeof useCharacterExport>
  await mountSuspended(
    defineComponent({
      setup() {
        api = useCharacterExport()
        return () => h("div")
      }
    })
  )
  return api
}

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

let characters: Character[] = []
let downloads: Download[] = []
let unreadable: string[] = []
let asked: object[] = []

const json = async (index = 0): Promise<CharactersExport> =>
  JSON.parse(await downloads[index]!.blob.text())
const archive = async () => unzipSync(new Uint8Array(await downloads[0]!.blob.arrayBuffer()))
const namesOf = (file: CharactersExport) => file.characters.map(({ name }) => name)

beforeEach(() => {
  downloads = spyDownloads()
  unreadable = []
  asked = []
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 31, 10, 30) })
  characters = [
    character(1, "Aldric", { hidden: true, portraitPath: "1/a.webp" }),
    character(2, "Ysolde", { calendarId: 42, birth: { day: 1, month: 0, year: 3 } }),
    character(3, "Hask", { portraitPath: "3/c.png" }),
    character(4, "Tobin", {
      portraitPath: "4/d.jpg",
      relationships: [
        {
          id: 1,
          name: "ami",
          hidden: false,
          target: { type: "character", id: 3, name: "Hask", isPrivate: false }
        }
      ]
    })
  ]
  registerEndpoint("/api/characters/query", (event) => {
    asked.push(getQuery(event))
    return { data: characters }
  })
  registerEndpoint("/api/calendars/query", () => ({ data: [calendar()] }))
  const appFetch = globalThis.fetch
  vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    const address = String(input)
    if (!address.startsWith(STORAGE)) return appFetch(input, init)
    const path = address.slice(STORAGE.length)
    return Promise.resolve(
      new Response(new TextEncoder().encode(path), {
        status: unreadable.includes(path) ? 404 : 200
      })
    )
  })
})

afterEach(async () => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  await useNuxtApp().$i18n.setLocale("en")
})

describe("useCharacterExport", () => {
  it("saves one character as text, named after them, read again from the server", async () => {
    const { exportCharacters, exporting } = await setup()

    const done = exportCharacters(world, [2], { format: "json", withPrivate: true })
    expect(exporting.value).toBe("json")
    expect(await done).toEqual({ skipped: [], isTooLarge: false })

    expect(exporting.value).toBeNull()
    expect(asked).toEqual([{ worldId: "7", full: "true" }])
    expect(downloads.map(({ name }) => name)).toEqual(["ysolde-2026-12-31.json"])
    const file = await json()
    expect(namesOf(file)).toEqual(["Ysolde"])
    expect(file.calendars).toHaveLength(1)
    expect(file.characters[0]).not.toHaveProperty("portrait")
  })

  it("saves several with their portraits, named after the world in the person's language", async () => {
    await useNuxtApp().$i18n.setLocale("fr")
    const { exportCharacters } = await setup()

    await exportCharacters(world, [1, 2, 3, 4], { format: "zip", withPrivate: true })

    expect(downloads.map(({ name }) => name)).toEqual(["la-cote-brisee-personnages-2026-12-31.zip"])
    const files = await archive()
    expect(Object.keys(files).toSorted()).toEqual([
      "characters.json",
      "portraits/1.webp",
      "portraits/2.png",
      "portraits/3.jpg"
    ])
    const file: CharactersExport = JSON.parse(strFromU8(files["characters.json"]!))
    for (const [index, stored] of [
      [0, "1/a.webp"],
      [2, "3/c.png"],
      [3, "4/d.jpg"]
    ] as const) {
      expect(strFromU8(files[file.characters[index]!.portrait!]!)).toBe(stored)
    }
    expect(file.characters[1]).not.toHaveProperty("portrait")
  })

  it("leaves no trace of a private character in a copy, not even a missing number", async () => {
    const { exportCharacters } = await setup()

    await exportCharacters(world, [1, 2, 3, 4], { format: "zip", withPrivate: false })

    const files = await archive()
    expect(Object.keys(files).toSorted()).toEqual([
      "characters.json",
      "portraits/1.png",
      "portraits/2.jpg"
    ])
    expect(strFromU8(files["characters.json"]!)).not.toContain("Aldric")
    const fetched = vi.mocked(globalThis.fetch).mock.calls.map(([input]) => String(input))
    expect(fetched).not.toContain(`${STORAGE}1/a.webp`)
  })

  it("keeps a character whose portrait cannot be read, and says which one", async () => {
    unreadable = ["3/c.png"]
    const { exportCharacters } = await setup()

    const { skipped } = await exportCharacters(world, [3, 4], { format: "zip", withPrivate: true })

    expect(skipped).toEqual(["Hask"])
    const files = await archive()
    expect(Object.keys(files).toSorted()).toEqual(["characters.json", "portraits/1.jpg"])
    const file: CharactersExport = JSON.parse(strFromU8(files["characters.json"]!))
    expect(file.characters.map(({ portrait }) => portrait)).toEqual([undefined, "portraits/1.jpg"])
  })

  it("leaves out a relationship with a character who is not exported", async () => {
    const { exportCharacters } = await setup()
    await exportCharacters(world, [4], { format: "json", withPrivate: true })
    await exportCharacters(world, [3, 4], { format: "json", withPrivate: true })

    expect((await json(0)).characters[0]).not.toHaveProperty("relationships")
    expect((await json(1)).characters[1]!.relationships).toEqual([
      { name: "ami", hidden: false, character: 0 }
    ])
  })

  it("says when the file is too large to import again", async () => {
    const content = "x".repeat(CHARACTERS_FILE_MAX)
    characters[1]!.sections = [{ id: 1, title: "Story", content, hidden: false }]
    const { exportCharacters } = await setup()

    for (const format of ["json", "zip"] as const) {
      const { isTooLarge } = await exportCharacters(world, [2], { format, withPrivate: true })
      expect(isTooLarge, format).toBe(true)
    }
    expect(downloads).toHaveLength(2)
  })

  it("makes one file at a time", async () => {
    const { exportCharacters } = await setup()
    await Promise.all([
      exportCharacters(world, [2], { format: "zip", withPrivate: true }),
      exportCharacters(world, [2], { format: "json", withPrivate: true })
    ])
    expect(downloads.map(({ name }) => name)).toEqual(["ysolde-2026-12-31.zip"])
  })

  it("rejects when nobody is left to export, ready for the next file", async () => {
    const { exportCharacters, exporting } = await setup()

    await expect(
      exportCharacters(world, [1], { format: "json", withPrivate: false })
    ).rejects.toThrow()
    await expect(
      exportCharacters(world, [99], { format: "json", withPrivate: true })
    ).rejects.toThrow()
    expect(exporting.value).toBeNull()
    expect(downloads).toEqual([])
  })
})
