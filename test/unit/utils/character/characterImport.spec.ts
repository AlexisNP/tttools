import { afterEach, describe, expect, it, vi } from "vitest"
import { strToU8, zipSync, type Zippable } from "fflate"
import { CHARACTERS_ARCHIVE_MAX, CHARACTERS_FILE_MAX } from "@@/models/CharacterExport"
import { CHARACTER_PORTRAIT_MAX_BYTES } from "@@/models/Characters"
import {
  characterImportProblem,
  characterRefusal,
  isReadablePortrait,
  readCharactersFile
} from "~/utils/character/characterImport"

const guard = (change: object = {}) => ({ name: "Mira", hidden: false, ...change })
const exported = (characters: object[] = [guard()], change: object = {}) => ({
  format: "leim-tools/characters",
  version: 1,
  calendars: [],
  categories: [],
  characters,
  ...change
})
const asFile = (content: unknown, name = "cast.json") => new File([JSON.stringify(content)], name)
const zipBytes = (files: Zippable) => zipSync(files) as Uint8Array<ArrayBuffer>
const zipFile = (files: Zippable) => new File([zipBytes(files)], "cast.zip")
const main = (content: unknown = exported()) => strToU8(JSON.stringify(content))
const refusal = (file: File) =>
  readCharactersFile(file).then(
    () => null,
    (error) => error.problem
  )

afterEach(() => vi.unstubAllGlobals())

describe("readCharactersFile", () => {
  it("reads a text file, which has no portraits even if it names some", async () => {
    const { data, images } = await readCharactersFile(
      asFile(exported([guard({ portrait: "portraits/1.webp" })]))
    )
    expect(data.characters).toMatchObject([{ name: "Mira", portrait: null, sections: [] }])
    expect(images.size).toBe(0)
  })

  it("reads an archive by what it holds, with its portraits and nothing else", async () => {
    const bytes = zipBytes({
      "characters.json": main(exported([guard({ portrait: "portraits/2.png" })])),
      "notes.json": strToU8("{}"),
      "portraits/2.png": strToU8("png"),
      "portraits/3.jpg": strToU8("jpg"),
      "portraits/4.svg": strToU8("<svg/>"),
      "portraits/../5.png": strToU8("no"),
      "../portraits/6.png": strToU8("no"),
      "run.exe": strToU8("no")
    })
    const { data, images } = await readCharactersFile(new File([bytes], "4f1c2e0a"))

    expect(data.characters[0]!.portrait).toBe("portraits/2.png")
    expect([...images].map(([name, { type }]) => [name, type])).toEqual([
      ["portraits/2.png", "image/png"],
      ["portraits/3.jpg", "image/jpeg"]
    ])
    expect(await images.get("portraits/2.png")!.text()).toBe("png")
  })

  it("reads an archive whose one text file was renamed", async () => {
    const { data } = await readCharactersFile(zipFile({ "my-cast.json": main() }))
    expect(data.characters).toHaveLength(1)
  })

  it("refuses what holds no characters", async () => {
    const code = "not_characters_file"
    for (const file of [
      asFile({ hello: "there" }),
      asFile(null),
      asFile([]),
      asFile(exported([])),
      new File(["{ characters"], "cast.json"),
      new File([new Uint8Array([0x50, 0x4b, 3, 4, 9, 9])], "cast.zip"),
      zipFile({ "readme.txt": strToU8("Hello") }),
      zipFile({ "a.json": main(), "b.json": main() }),
      zipFile({ "../characters.json": main() }),
      zipFile({ "characters/7-leim.zip": strToU8("PK") })
    ]) {
      expect(await refusal(file)).toEqual({ code })
    }
  })

  it("says that a calendar's file is one, zipped or not", async () => {
    const calendar = { format: "leim-tools/calendar", version: 1, calendar: { name: "Léïm" } }
    expect(await refusal(asFile(calendar))).toEqual({ code: "calendar_file" })
    expect(await refusal(zipFile({ "leim-2026-12-31.json": main(calendar) }))).toEqual({
      code: "calendar_file"
    })
  })

  it("refuses a file too large, before unpacking it", async () => {
    const large = new Uint8Array(CHARACTERS_FILE_MAX + 1)
    expect(await refusal(new File([large], "cast.json"))).toEqual({ code: "too_large" })
    expect(await refusal(zipFile({ "characters.json": large }))).toEqual({ code: "too_large" })

    const huge = asFile(exported())
    Object.defineProperty(huge, "size", { value: CHARACTERS_ARCHIVE_MAX + 1 })
    const read = vi.spyOn(huge, "arrayBuffer")
    expect(await refusal(huge)).toEqual({ code: "too_large" })
    expect(read).not.toHaveBeenCalled()
  })

  it("refuses an archive whose portraits unpack to too much together", async () => {
    const image = new Uint8Array(CHARACTER_PORTRAIT_MAX_BYTES)
    const files: Zippable = { "characters.json": main() }
    for (let number = 1; number <= 200; number++) files[`portraits/${number}.png`] = image
    const file = zipFile(files)
    expect(file.size).toBeLessThan(CHARACTERS_FILE_MAX)
    expect(await refusal(file)).toEqual({ code: "too_large" })
  })

  it("counts what a stored entry really holds, whatever the archive says", async () => {
    const bytes = zipSync({
      "characters.json": [new Uint8Array(CHARACTERS_FILE_MAX + 1), { level: 0 }]
    })
    const view = new DataView(bytes.buffer)
    const directory = view.getUint32(bytes.length - 22 + 16, true)
    view.setUint32(directory + 24, 1, true)
    expect(await refusal(new File([bytes as Uint8Array<ArrayBuffer>], "cast.zip"))).toEqual({
      code: "too_large"
    })
  })

  it("leaves out a portrait that is too large, and keeps the rest", async () => {
    const { data, images } = await readCharactersFile(
      zipFile({
        "characters.json": main(exported([guard({ portrait: "portraits/1.png" })])),
        "portraits/1.png": new Uint8Array(CHARACTER_PORTRAIT_MAX_BYTES + 1)
      })
    )
    expect(data.characters[0]!.portrait).toBe("portraits/1.png")
    expect(images.size).toBe(0)
  })

  it("points to the first character with a problem", async () => {
    const file = asFile(
      exported([guard(), guard({ name: " Joss ", wiki: "ftp://x" }), guard({ calendar: 4 })])
    )
    expect(await refusal(file)).toMatchObject({
      code: "invalid_character",
      number: 2,
      name: "Joss",
      part: "wiki"
    })
  })
})

describe("characterImportProblem", () => {
  const file = exported([guard(), guard({ name: "x".repeat(121) }), guard({ name: 4 })])
  const issue = (path: PropertyKey[], code = "custom") => ({ path, code })
  const problem = (...issues: ReturnType<typeof issue>[]) => characterImportProblem(issues, file)

  it("tells a newer file, too many characters, and lists with a problem", () => {
    expect(problem(issue(["version"], "too_big"))).toEqual({ code: "newer_version" })
    expect(problem(issue(["version"], "invalid_type"))).toEqual({ code: "not_characters_file" })
    expect(problem(issue(["characters"], "too_big"))).toEqual({ code: "too_large" })
    expect(problem(issue(["categories", 2, "name"]))).toEqual({ code: "invalid_categories" })
    expect(problem(issue(["calendars", 0]))).toEqual({ code: "invalid_calendars" })
    expect(problem()).toEqual({ code: "not_characters_file" })
  })

  it("says where in the character, from 1, and how many other problems there are", () => {
    const code = "invalid_character"
    expect(
      problem(issue(["characters", 0, "sections", 1, "content"], "too_big"), issue(["version"]))
    ).toEqual({
      code,
      number: 1,
      name: "Mira",
      part: "sections",
      item: 2,
      isTooLong: true,
      more: 1
    })
    expect(problem(issue(["characters", 0, "sections", 0, "title"], "too_big"))).toEqual({
      code,
      number: 1,
      name: "Mira",
      part: "sections",
      item: 1,
      more: 0
    })
    for (const field of ["birth", "death", "calendar", "hiddenDeath"]) {
      expect(problem(issue(["characters", 0, field]))).toMatchObject({ part: "dates" })
    }
    expect(problem(issue(["characters", 0]))).toEqual({ code, number: 1, name: "Mira", more: 0 })
  })

  it("does not name a character whose name is wrong", () => {
    for (const index of [1, 2, 9]) {
      expect(problem(issue(["characters", index, "name"]))).toEqual({
        code: "invalid_character",
        number: index + 1,
        part: "name",
        more: 0
      })
    }
  })
})

describe("characterRefusal", () => {
  it("knows the limits and the changes the API tells of", () => {
    const refused = (path: string, code: string) =>
      characterRefusal([{ path: [path], code, message: "" }])
    expect(refused("characters", "too_many_rows")).toEqual({ code: "world_full" })
    expect(refused("categories", "too_many_rows")).toEqual({ code: "categories_full" })
    expect(refused("characters", "unknown_target")).toEqual({ code: "world_changed" })
    expect(refused("id", "world_not_found")).toEqual({ code: "unknown" })
    expect(characterRefusal([])).toEqual({ code: "unknown" })
  })
})

describe("isReadablePortrait", () => {
  it("takes an image the browser can read, and does not try the others", async () => {
    const close = vi.fn()
    const decode = vi.fn(async (_: Blob) => ({ close }))
    vi.stubGlobal("createImageBitmap", decode)
    expect(await isReadablePortrait(new Blob(["x"], { type: "image/png" }))).toBe(true)
    expect(close).toHaveBeenCalledOnce()

    expect(await isReadablePortrait(new Blob(["x"], { type: "image/svg+xml" }))).toBe(false)
    expect(await isReadablePortrait(new Blob([], { type: "image/png" }))).toBe(false)
    expect(decode).toHaveBeenCalledOnce()

    decode.mockRejectedValue(new Error("broken"))
    expect(await isReadablePortrait(new Blob(["x"], { type: "image/png" }))).toBe(false)
  })
})
