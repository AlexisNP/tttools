import { readFile } from "node:fs/promises"
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, fetch, setup, url } from "@nuxt/test-utils/e2e"
import { unzipSync, strFromU8 } from "fflate"
import {
  admin,
  createCategory,
  createCharacter,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"
import { openCalendarOptions } from "../helpers/calendarOptions"
import { calendarTemplates } from "#shared/utils/calendar/templates"
import { seededRandom } from "#shared/utils/calendar/templates/random"

type Page = Awaited<ReturnType<typeof createPage>>

/**
 * Calendars through files, in a browser: the GM saves a calendar from its options or from its
 * card on the world page, as JSON or zipped, then imports the file into another world from the
 * template chooser. The new calendar is the same, down to its private content and its orphaned
 * events, with its events' descriptions made safe; a copy for the players leaves private
 * content out; a file that is not a calendar is refused with a toast saying so.
 */
describe("calendar import and export", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  /** The world the calendar comes from, and the one it is imported into */
  let fromWorld: number
  let toWorld: number
  /** The calendar saved to files: the Harptos template, with private content and more */
  let source: { id: number; name: string }
  let characterLink: string

  beforeAll(async () => {
    gm = await createUser("Files GM")
    fromWorld = (await createWorld(gm)).id
    toWorld = (await createWorld(gm)).id

    // Harptos has it all: weeks, extra days, a leap rule, seasons, an era, a moon, categories
    const harptos = calendarTemplates.find(({ id }) => id === "harptos")!
    const built = harptos.build({
      locale: "en",
      now: new Date(2026, 0, 1),
      random: seededRandom(1)
    })
    const response = await fetch("/api/calendars/create", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: gm.cookie },
      body: JSON.stringify({ ...built, name: "Realms", worldId: fromWorld })
    })
    const { data } = await response.json()
    source = { id: data.id, name: "Realms" }

    // What the template has not: private content, a wiki link, an unsafe description, an orphan
    const { error } = await admin.from("calendar_moons").insert({
      name: "Tears",
      cycle: 12.5,
      rounding: "floor",
      color: "#fecaca",
      shadow_color: "#7f1d1d",
      hidden: true,
      calendar_id: source.id
    })
    if (error) throw error
    const secrets = await createCategory(source.id, "Secrets", "red")
    await admin.from("calendar_event_categories").update({ hidden: true }).eq("id", secrets.id)
    const today = built.today
    await createEvent(source.id, "Cult meeting", today, { category: secrets.id })
    await createEvent(source.id, "Hidden plot", today, { hidden: true })
    const [feasts, plots] = await Promise.all([
      createCategory(source.id, "Masked feasts", "amber"),
      createCategory(source.id, "Masked plots", "violet")
    ])
    await createEvent(source.id, "Masked ball", today, {
      categoryIds: [feasts.id, plots.id, secrets.id],
      secretCategoryIds: [plots.id, secrets.id]
    })
    await createEvent(source.id, "Library visit", today, {
      wiki: "https://example.com/candlekeep",
      description: '<p>Read <strong>everything</strong>.</p><script>alert("pwned")</script>'
    })
    const elminster = await createCharacter(fromWorld, "Elminster")
    characterLink = `<span data-character="${elminster.short_id}">Elminster</span>`
    await createEvent(source.id, "Council", today, {
      description: `<p>With ${characterLink}.</p>`
    })
    // Shieldmeet only has a day in years a leap rule gives it: 1493 is not one of them
    const shieldmeet = built.months.findIndex(({ name }) => name === "Shieldmeet")
    await createEvent(
      source.id,
      "Lost festival",
      { day: 1, month: shieldmeet, year: 1493 },
      { orphaned: true }
    )
  })
  afterAll(() => deleteUser(gm))

  async function openPage(path: string, width = 1440) {
    const page = await createPage(undefined, { viewport: { width, height: 900 } })
    page.setDefaultTimeout(15_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(path), { waitUntil: "hydration" })
    return page
  }

  /**
   * Clicks what downloads a file; returns its name, its path and its JSON, unzipped if need be.
   * The browser keeps the file under a random name without extension: importing it from there
   * also checks that the import tells a zip by what it holds.
   */
  async function download(page: Page, click: () => Promise<void>) {
    const [file] = await Promise.all([page.waitForEvent("download"), click()])
    const path = await file.path()
    const bytes = await readFile(path)
    const name = file.suggestedFilename()
    const entries = name.endsWith(".zip") ? Object.values(unzipSync(bytes)) : [bytes]
    expect(entries).toHaveLength(1)
    return { name, path, json: JSON.parse(strFromU8(entries[0]!)) }
  }

  /** Imports the file at `path` into the second world, and waits for its calendar's page */
  async function importFile(page: Page, path: string) {
    await page.goto(url(`/my/worlds/${toWorld}`), { waitUntil: "hydration" })
    await page.getByTestId("world-add-calendar").click()
    await page.getByTestId("template-import-input").setInputFiles(path)
    await expect.poll(() => page.getByText("Calendar imported").first().isVisible()).toBe(true)
    await page.waitForURL(/\/my\/calendars\/\d+/)
    return Number(/\/my\/calendars\/(\d+)/.exec(page.url())![1])
  }

  /** A calendar as stored, without ids, its lists in a stable order */
  async function stored(id: number) {
    const [calendar, months, categories, moons, events] = await Promise.all([
      admin
        .from("calendars")
        .select("name, color, state, today, weekdays, week_start, leap_rules, seasons, eras")
        .eq("id", id)
        .single(),
      admin
        .from("calendar_months")
        .select("name, days, position, kind, in_week")
        .eq("calendar_id", id)
        .order("position"),
      admin
        .from("calendar_event_categories")
        .select("name, color, hidden")
        .eq("calendar_id", id)
        .order("name"),
      admin
        .from("calendar_moons")
        .select("name, cycle, shift, rounding, color, shadow_color, hidden")
        .eq("calendar_id", id)
        .order("id"),
      admin
        .from("calendar_events")
        .select(
          "title, description, location, start_date, end_date, hidden, wiki, repeat, orphaned, category(name), links:calendar_event_categories_links(secret, category:calendar_event_categories(name))"
        )
        .eq("calendar_id", id)
        .order("title")
    ])
    return {
      calendar: calendar.data,
      months: months.data,
      categories: categories.data,
      moons: moons.data,
      events: events.data?.map(({ links, ...event }) => ({
        ...event,
        links: links.map((link) => JSON.stringify(link)).sort()
      }))
    }
  }

  it("saves a calendar from its options, and imports the file into another world", async () => {
    const page = await openPage(`/my/calendars/${source.id}`)
    const dialog = await openCalendarOptions(page)
    await dialog.getByTestId("options-tab-export").click()
    const file = await download(page, () => dialog.getByTestId("options-export-json").click())

    expect(file.name).toMatch(/^realms-\d{4}-\d{2}-\d{2}\.json$/)
    expect(file.json).toMatchObject({ format: "leim-tools/calendar", version: 1 })
    await page.keyboard.press("Escape")

    const id = await importFile(page, file.path)
    const [original, imported] = await Promise.all([stored(source.id), stored(id)])
    // The same calendar, as a draft, its description without the script
    const library = original.events!.find(({ title }) => title === "Library visit")!
    library.description = "<p>Read <strong>everything</strong>.</p>"
    expect(imported).toEqual({ ...original, calendar: { ...original.calendar, state: "draft" } })
    expect(imported.events).toHaveLength(original.events!.length)
    expect(imported.events!.find(({ orphaned }) => orphaned)?.title).toBe("Lost festival")
    expect(imported.events!.find(({ title }) => title === "Council")?.description).toBe(
      `<p>With ${characterLink}.</p>`
    )

    expect(imported.events!.find(({ title }) => title === "Masked ball")).toMatchObject({
      category: { name: "Masked feasts" },
      links: [
        JSON.stringify({ secret: true, category: { name: "Masked plots" } }),
        JSON.stringify({ secret: true, category: { name: "Secrets" } })
      ]
    })

    const { data: world } = await admin.from("calendars").select("world_id").eq("id", id).single()
    expect(world!.world_id).toBe(toWorld)
    // The calendar opens on its date, its moons drawn, the private one dashed for the GM
    await expect.poll(() => page.locator("h1").first().textContent()).toContain("1 Hammer 1492")
    await expect.poll(() => page.getByText("Cult meeting").count()).toBeGreaterThan(0)
    await page.close()
  })

  it("saves a zipped calendar from its card, and imports the zip", async () => {
    const page = await openPage(`/my/worlds/${fromWorld}`)
    await page.locator("li", { hasText: source.name }).getByTestId("calendar-card-menu").click()
    const file = await download(page, () => page.getByTestId("calendar-card-export-zip").click())
    expect(file.name).toMatch(/^realms-\d{4}-\d{2}-\d{2}\.zip$/)

    const id = await importFile(page, file.path)
    const imported = await stored(id)
    expect(imported.events!.map(({ title }) => title)).toEqual(
      (await stored(source.id)).events!.map(({ title }) => title)
    )
    await page.close()
  })

  it("leaves private content out of a copy for the players", async () => {
    const page = await openPage(`/my/calendars/${source.id}`)
    const dialog = await openCalendarOptions(page)
    await dialog.getByTestId("options-tab-export").click()
    await dialog.getByTestId("options-export-without-private").click()
    const { json } = await download(page, () => dialog.getByTestId("options-export-json").click())

    const titles = json.calendar.events.map(({ title }: { title: string }) => title)
    expect(titles).toContain("Library visit")
    expect(titles).not.toContain("Hidden plot")
    expect(titles).not.toContain("Cult meeting")
    expect(
      json.calendar.events.find(({ title }: { title: string }) => title === "Council").description
    ).toBe("<p>With Elminster.</p>")
    expect(json.calendar.categories.map(({ name }: { name: string }) => name)).not.toContain(
      "Secrets"
    )
    expect(titles).toContain("Masked ball")
    expect(JSON.stringify(json)).toContain("Masked feasts")
    expect(JSON.stringify(json)).not.toMatch(/Masked plots|"secret"/)
    expect(json.calendar.moons.map(({ name }: { name: string }) => name)).toEqual(["Selûne"])
    await page.close()
  })

  it("refuses a file that is not a calendar, and lets the GM try another one", async () => {
    const page = await openPage(`/my/worlds/${toWorld}`, 375)
    await page.getByTestId("world-add-calendar").click()
    const before = (await admin.from("calendars").select("id").eq("world_id", toWorld)).data!

    await page.getByTestId("template-import-input").setInputFiles({
      name: "notes.json",
      mimeType: "application/json",
      buffer: Buffer.from('{ "notes": "Not a calendar" }')
    })
    await expect
      .poll(() => page.getByText("This file is not a calendar exported from this app.").isVisible())
      .toBe(true)
    expect(page.url()).toContain(`/my/worlds/${toWorld}`)
    expect(await page.getByTestId("template-import").isEnabled()).toBe(true)
    const after = (await admin.from("calendars").select("id").eq("world_id", toWorld)).data!
    expect(after).toHaveLength(before.length)
    await page.close()
  })
})
