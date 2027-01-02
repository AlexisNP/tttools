import { readFile } from "node:fs/promises"
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import { strFromU8, unzipSync } from "fflate"
import type { CharactersExport } from "@@/models/CharacterExport"
import { violations } from "../helpers/a11y"
import {
  admin,
  createCalendar,
  createCharacter,
  createCharacterCategory,
  createEvent,
  createRelationship,
  createSection,
  createUser,
  createWorld,
  deleteUser,
  removePortraitFiles,
  type TestUser
} from "../helpers/supabase"

type Page = Awaited<ReturnType<typeof createPage>>

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
)
const SECRETS = [
  "Mordred",
  "Hushed reckoning",
  "Whispermoon",
  "Spies",
  "Smugglers",
  "Betrayal",
  "poisoned",
  "nemesis",
  "handler"
]

describe("character import and export", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let source: { id: number; name: string }

  async function createHushedCalendar(worldId: number) {
    const calendar = await createCalendar(worldId, "draft", { name: "Hushed reckoning" })
    const { error } = await admin
      .from("calendar_months")
      .update({ name: "Whispermoon" })
      .eq("calendar_id", calendar.id)
      .eq("position", 1)
    if (error) throw error
    return calendar
  }

  beforeAll(async () => {
    gm = await createUser("Cast GM")
    source = await createWorld(gm)
    const [calendar, hushed] = [
      await createCalendar(source.id, "published", { name: "Tide count" }),
      await createHushedCalendar(source.id)
    ]
    const sailors = await createCharacterCategory(source.id, "Sailors", { color: "blue" })
    const smugglers = await createCharacterCategory(source.id, "Smugglers", { color: "red" })
    const spies = await createCharacterCategory(source.id, "Spies", { hidden: true })

    const ysolde = await createCharacter(source.id, "Ysolde Marrow", {
      pronouns: "she/her",
      description: "Harbour captain",
      wiki: "https://example.com/ysolde",
      calendar_id: calendar.id,
      birth: { day: 4, month: 1, year: -28 },
      categoryIds: [sailors.id, smugglers.id],
      secretCategoryIds: [smugglers.id]
    })
    const joss = await createCharacter(source.id, "Joss", {
      calendar_id: hushed.id,
      birth: { day: 2, month: 1, year: 7 }
    })
    const mordred = await createCharacter(source.id, "Mordred", {
      hidden: true,
      categoryIds: [spies.id]
    })

    const { error } = await admin
      .from("character_hidden_dates")
      .insert({ character_id: ysolde.id, death: { day: 9, month: 1, year: 5 } })
    if (error) throw error
    await createSection(ysolde.id, "Story", { content: "<p>Born on a <em>barge</em>.</p>" })
    await createSection(ysolde.id, "Betrayal", {
      content: "<p>She poisoned the well.</p>",
      hidden: true,
      position: 1
    })
    await createRelationship(ysolde.id, { characterId: joss.id }, "brother", { color: "sky" })
    await createRelationship(ysolde.id, { characterId: mordred.id }, "nemesis")
    await createRelationship(ysolde.id, { categoryId: spies.id }, "handler", { hidden: true })
    await createRelationship(joss.id, { characterId: ysolde.id }, "sister")

    const portrait = `${ysolde.id}/portrait.png`
    const upload = await admin.storage
      .from("character-portraits")
      .upload(portrait, new Blob([PNG], { type: "image/png" }))
    if (upload.error) throw upload.error
    await admin.from("characters").update({ portrait_path: portrait }).eq("id", ysolde.id)
  })
  afterAll(async () => {
    const { data } = await admin
      .from("characters")
      .select("id, world:worlds!inner(gm_id)")
      .eq("world.gm_id", gm.id)
      .not("portrait_path", "is", null)
    await removePortraitFiles(...(data ?? []).map(({ id }) => id))
    await deleteUser(gm)
  })

  async function openPage(path: string, width = 1440) {
    const page = await createPage(undefined, { viewport: { width, height: 900 } })
    page.setDefaultTimeout(15_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((cookie) => ({ ...cookie, url: url("/") }))
      ])
    await page.goto(url(path), { waitUntil: "hydration" })
    return page
  }
  const openCast = (worldId: number, width?: number) =>
    openPage(`/my/worlds/${worldId}/characters`, width)

  async function download(page: Page, testId: string) {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId(testId).click()
    ])
    return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) }
  }

  async function exportCast(format: "zip" | "json", { withoutPrivate = false } = {}) {
    const page = await openCast(source.id)
    await page.getByTestId("characters-menu").click()
    await page.getByTestId("characters-export-all").click()
    if (withoutPrivate) await page.getByTestId("characters-export-without-private").click()
    const file = await download(page, `characters-export-${format}`)
    await page.close()
    return file
  }

  async function choose(page: Page, content: Uint8Array | string, name = "cast.zip") {
    await page.getByTestId("characters-menu").click()
    await page.getByTestId("characters-import-open").click()
    await page
      .getByTestId("characters-import-file-input")
      .setInputFiles({ name, mimeType: "application/octet-stream", buffer: Buffer.from(content) })
  }

  async function confirmImport(page: Page, count: number) {
    await page.getByTestId("characters-import-submit").click()
    await expect.poll(() => page.getByTestId("characters-import").count()).toBe(0)
    await page
      .getByText(count === 1 ? "1 character imported" : `${count} characters imported`)
      .first()
      .waitFor()
  }

  async function stored(worldId: number) {
    const { data, error } = await admin
      .from("characters")
      .select(
        `id, name, pronouns, description, hidden, wiki, birth, death, portrait_path,
        calendar:calendars (name),
        hiddenDates:character_hidden_dates (birth, death),
        links:character_categories_links (secret, category:character_categories (name, color, hidden)),
        sections:character_sections (title, content, hidden, position),
        relationships:character_relationships!character_id (name, hidden, color,
          character:characters!target_character_id (name, world_id),
          category:character_categories (name))`
      )
      .eq("world_id", worldId)
      .order("name")
      .order("id")
      .order("position", { referencedTable: "character_sections" })
    if (error) throw error
    const byText = (a: unknown, b: unknown) => JSON.stringify(a).localeCompare(JSON.stringify(b))
    return (data as unknown as StoredCharacter[]).map(
      ({ id, portrait_path: portrait, links, sections, relationships, ...details }) => ({
        id,
        portrait,
        content: {
          ...details,
          hasPortrait: portrait !== null,
          links: links.toSorted(byText),
          sections: sections.map(({ title, content, hidden }) => ({ title, content, hidden })),
          relationships: relationships
            .map(({ character, ...relationship }) => {
              if (character) expect(character.world_id).toBe(worldId)
              return { ...relationship, character: character?.name ?? null }
            })
            .toSorted(byText)
        }
      })
    )
  }
  interface StoredCharacter {
    id: number
    name: string
    hidden: boolean
    birth: object | null
    portrait_path: string | null
    calendar: { name: string } | null
    links: object[]
    sections: { title: string; content: string; hidden: boolean }[]
    relationships: {
      name: string
      hidden: boolean
      color: string | null
      character: { name: string; world_id: number } | null
      category: { name: string } | null
    }[]
  }
  const contents = async (worldId: number) => (await stored(worldId)).map(({ content }) => content)

  async function createTwinWorld() {
    const world = await createWorld(gm)
    await createCalendar(world.id, "published", { name: "Tide count" })
    await createHushedCalendar(world.id)
    return world.id
  }

  it("moves a whole cast to another world, then knows it is already there", async () => {
    const file = await exportCast("zip")
    expect(file.name).toMatch(/^world-[\da-f]+-characters-\d{4}-\d{2}-\d{2}\.zip$/)
    const target = await createTwinWorld()

    const page = await openCast(target)
    await choose(page, file.bytes)
    await page.getByTestId("characters-import-facts").waitFor()
    expect(await page.getByTestId("characters-import-facts").innerText()).toContain(
      "2 public and 1 private."
    )
    expect(await page.getByTestId("characters-import-years").count()).toBe(0)
    expect(await violations(page)).toEqual([])
    await confirmImport(page, 3)

    const [original, imported] = await Promise.all([stored(source.id), stored(target)])
    expect(original).toHaveLength(3)
    expect(imported.map(({ content }) => content)).toEqual(original.map(({ content }) => content))
    const ids = new Set(original.map(({ id }) => id))
    expect(imported.filter(({ id }) => ids.has(id))).toEqual([])

    const portrait = imported.find(({ portrait }) => portrait)!.portrait!
    const image = page.locator(`img[src*="${portrait}"]`).first()
    await expect
      .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
      .toBe(1)

    await choose(page, file.bytes)
    await page.getByTestId("characters-import-nothing").waitFor()
    expect(await page.getByTestId("characters-import-submit").isDisabled()).toBe(true)
    await page.getByTestId("characters-import-skip").click()
    await confirmImport(page, 3)
    expect((await contents(target)).map(({ name }) => name)).toEqual([
      "Joss",
      "Joss",
      "Mordred",
      "Mordred",
      "Ysolde Marrow",
      "Ysolde Marrow"
    ])
    await page.close()
  })

  it("brings back a deleted character, tied again to those who stayed", async () => {
    const file = await exportCast("zip")
    const before = await stored(source.id)
    const joss = before.find(({ content }) => content.name === "Joss")!
    const { error } = await admin.from("characters").delete().eq("id", joss.id)
    if (error) throw error

    const page = await openCast(source.id)
    await choose(page, file.bytes)
    await confirmImport(page, 1)
    await page.close()

    const after = await stored(source.id)
    const back = after.find(({ content }) => content.name === "Joss")!
    expect(back.content).toEqual(joss.content)
    expect(back.content.relationships).toMatchObject([
      { name: "sister", character: "Ysolde Marrow" }
    ])
    const others = ({ id }: { id: number }) => id !== joss.id && id !== back.id
    expect(after.filter(others).map(({ id }) => id)).toEqual(
      before.filter(others).map(({ id }) => id)
    )

    const ysolde = after.find(({ content }) => content.name === "Ysolde Marrow")!
    await createRelationship(ysolde.id, { characterId: back.id }, "brother")
  })

  it("keeps only the years in a world without the calendar, and no portrait from text", async () => {
    const file = await exportCast("json")
    expect(file.name).toMatch(/\.json$/)
    const target = (await createWorld(gm)).id

    const page = await openCast(target)
    await choose(page, file.bytes)
    await page.getByTestId("characters-import-years").waitFor()
    const warning = await page.getByTestId("characters-import-years").innerText()
    expect(warning).toContain("2 characters will keep only the year of their dates.")
    expect(warning).toContain('"Hushed reckoning"')
    expect(warning).toContain('"Tide count"')
    await page.getByTestId("characters-import-private").click()
    await confirmImport(page, 3)
    await page.close()

    const imported = await contents(target)
    expect(
      imported.map(({ name, hidden, birth, calendar, hasPortrait }) => ({
        name,
        hidden,
        birth,
        calendar,
        hasPortrait
      }))
    ).toEqual(
      [
        { name: "Joss", birth: { day: 1, month: -1, year: 7 } },
        { name: "Mordred", birth: null },
        { name: "Ysolde Marrow", birth: { day: 1, month: -1, year: -28 } }
      ].map((character) => ({ ...character, hidden: true, calendar: null, hasPortrait: false }))
    )
  })

  it("leaves every secret out of a copy for the players", async () => {
    const whole = strFromU8(unzipSync((await exportCast("zip")).bytes)["characters.json"]!)
    for (const secret of SECRETS) expect(whole).toContain(secret)

    const files = unzipSync((await exportCast("zip", { withoutPrivate: true })).bytes)
    expect(Object.keys(files).sort()).toEqual(["characters.json", "portraits/1.png"])
    const text = strFromU8(files["characters.json"]!)
    for (const secret of SECRETS) expect(text).not.toContain(secret)
    const { characters }: CharactersExport = JSON.parse(text)
    expect(characters.map(({ name }) => name).sort()).toEqual(["Joss", "Ysolde Marrow"])
    const ysolde = characters.find(({ name }) => name === "Ysolde Marrow")!
    expect(ysolde).not.toHaveProperty("death")
    expect(ysolde.relationships!.map(({ name }) => name)).toEqual(["brother"])
  })

  it.each([1440, 375])("leaves out the links to events, and says so, at %ipx", async (width) => {
    const world = await createWorld(gm)
    const calendar = await createCalendar(world.id)
    const siege = await createEvent(calendar.id, "Siege of Port-Cendre")
    const ilse = await createCharacter(world.id, "Ilse")
    const mira = await createCharacter(world.id, "Mira")
    await createRelationship(ilse.id, { characterId: mira.id }, "sister")
    await createRelationship(ilse.id, { eventId: siege.id }, "strategist")
    const note = (page: Page) => page.getByTestId("characters-export-left-out")

    const list = await openCast(world.id, width)
    await list.getByTestId("characters-menu").click()
    await list.getByTestId("characters-export-all").click()
    await note(list).waitFor()
    expect(await note(list).innerText()).toBe("Relationships with events are not exported.")
    expect(await violations(list)).toEqual([])
    const text = strFromU8((await download(list, "characters-export-json")).bytes)
    await list.close()
    expect(text).toContain("sister")
    expect(text).not.toContain("strategist")
    expect(text).not.toContain("Siege")

    const page = await openPage(`/my/characters/${ilse.id}`, width)
    await page.getByTestId("character-export").click()
    await note(page).waitFor()
    expect(await note(page).innerText()).toBe(
      "Relationships with events, or with characters that are not in the file, are not exported."
    )
    await page.close()
  })

  it("refuses a wrong file on a phone, then takes the right one", async () => {
    const { bytes } = await exportCast("zip")
    const page = await openCast(source.id, 375)
    await page.getByTestId("characters-menu").click()
    await page.getByTestId("characters-export-all").click()
    await page.getByTestId("characters-export").waitFor()
    expect(await violations(page)).toEqual([])
    await page.keyboard.press("Escape")
    await expect.poll(() => page.getByTestId("characters-export").count()).toBe(0)

    await choose(page, '{ "notes": "Not a cast" }', "notes.json")
    await page.getByTestId("characters-import-error").waitFor()
    expect(await page.getByTestId("characters-import-error").innerText()).toContain(
      "This file does not hold characters exported from TTTools."
    )
    expect(await violations(page)).toEqual([])
    await page
      .getByTestId("characters-import-file-input")
      .setInputFiles({ name: "cast.zip", mimeType: "application/zip", buffer: bytes })
    await page.getByTestId("characters-import-nothing").waitFor()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    ).toBeLessThanOrEqual(0)
    await page.close()
  })

  it("imports the characters found in the account archive", async () => {
    const account = await openPage("/my/account")
    const archive = unzipSync((await download(account, "account-export")).bytes)
    await account.close()
    const paths = Object.keys(archive).filter((path) => path.startsWith(`characters/${source.id}-`))
    expect(paths).toHaveLength(1)
    const target = await createTwinWorld()

    const page = await openCast(target)
    await choose(page, archive[paths[0]!]!)
    await confirmImport(page, 3)
    await page.close()
    expect(await contents(target)).toEqual(await contents(source.id))
  })
})
