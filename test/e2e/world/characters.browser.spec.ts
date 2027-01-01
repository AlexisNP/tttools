import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import { violations } from "../helpers/a11y"
import {
  admin,
  createCalendar,
  createCharacter,
  createCharacterCategory,
  createEvent,
  createSection,
  createUser,
  createWorld,
  deleteUser,
  portraitFiles,
  removePortraitFiles,
  type TestUser
} from "../helpers/supabase"

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
)

describe("a character's page", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let other: TestUser
  let world: { id: number; name: string }
  let calendar: { id: number; short_id: string; name: string }
  let character: { id: number; short_id: string }

  beforeAll(async () => {
    ;[gm, other] = await Promise.all([createUser("Character GM"), createUser("Other")])
    world = await createWorld(gm)
    calendar = await createCalendar(world.id)
    character = await createCharacter(world.id, "Ysolde Marrow", {
      calendar_id: calendar.id,
      birth: { day: 4, month: 1, year: -28 }
    })
    const { error } = await admin
      .from("character_hidden_dates")
      .insert({ character_id: character.id, death: { day: 9, month: 1, year: 5 } })
    if (error) throw error
    await createSection(character.id, "Story", { content: "<p>Born on a barge.</p>" })
  })
  afterAll(async () => {
    await removePortraitFiles(character.id)
    await Promise.all([gm, other].map(deleteUser))
  })

  const path = () => `/my/characters/${character.id}`
  async function open(user: TestUser | null, width = 1440, to = path()) {
    const page = await createPage(undefined, { viewport: { width, height: 900 } })
    page.setDefaultTimeout(15_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...(user?.cookies ?? []).map((cookie) => ({ ...cookie, url: url("/") }))
      ])
    await page.goto(url(to), { waitUntil: "hydration" })
    return page
  }

  it("is written on the server, dates in the calendar included", async () => {
    const html = await (await fetch(url(path()), { headers: { cookie: gm.cookie } })).text()
    for (const text of ["Ysolde Marrow", "4 Secundo -28", "9 Secundo 5", "Born on a barge."]) {
      expect(html).toContain(text)
    }
  })

  it("shows visitors neither the hidden date nor the private section, even in the HTML", async () => {
    const secret = await createSection(character.id, "Secrets", {
      content: "<p>She sank it.</p>",
      hidden: true
    })
    const to = `/characters/${character.short_id}`
    for (const cookie of ["", other.cookie, gm.cookie]) {
      const html = await (
        await fetch(url(to), { headers: { cookie: `${cookie}; tttools_lang=en` } })
      ).text()
      for (const shown of ["Ysolde Marrow", "4 Secundo -28", "33 years", "Born on a barge."]) {
        expect(html).toContain(shown)
      }
      for (const hidden of ["9 Secundo", "Secrets", "She sank it", "Hidden from", "hiddenDeath"]) {
        expect(html).not.toContain(hidden)
      }
      expect(html.includes("as everyone sees it"), "the GM only").toBe(cookie === gm.cookie)
    }

    const page = await open(null, 375, to)
    expect(await page.getByTestId("character-section-edit").count()).toBe(0)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    ).toBeLessThanOrEqual(0)
    await page.getByTestId("character-calendar").getByRole("link").click()
    await page.waitForURL(`**/calendars/${calendar.short_id}`)
    await page.close()
    await admin.from("character_sections").delete().eq("id", secret.id)
  })

  it("does not load the text editor with the public page", async () => {
    const html = await (await fetch(url(`/characters/${character.short_id}`))).text()
    const loaded = html.match(/<(?:link rel="modulepreload"|script)[^>]*>/g) ?? []
    const scripts = [...new Set(loaded.join().match(/\/_nuxt\/[\w-]+\.js/g))]
    expect(scripts.length).toBeGreaterThan(0)
    const sources = await Promise.all(
      scripts.map(async (script) => (await fetch(url(script))).text())
    )
    expect(scripts.filter((_, index) => sources[index]!.includes("ProseMirror"))).toEqual([])
  })

  it("leads from the author's profile to the character, and the GM back to their page", async () => {
    const page = await open(gm, 1440, `/users/${gm.id}`)
    await page
      .getByTestId("profile-characters")
      .getByRole("link", { name: "Ysolde Marrow" })
      .click()
    await page.waitForURL(`**/characters/${character.short_id}`)
    await expect.poll(() => page.getByTestId("character-section").count()).toBe(1)
    await page.getByTestId("character-own").getByRole("link").click()
    await page.waitForURL(`**${path()}`)
    await page.getByTestId("character-date-hidden").waitFor()
    await page.close()
  })

  it("is not found for anyone else, even when the character is public", async () => {
    const page = await open(other)
    await page.getByTestId("character-not-found").waitFor()
    expect(await page.getByTestId("character-edit").count()).toBe(0)
    expect(await page.content()).not.toContain("9 Secundo 5")
    await page.close()
  })

  it.each([1440, 375])("passes axe and fits at %ipx, forms open", async (width) => {
    const page = await open(gm, width)
    const check = async () => {
      expect(await violations(page)).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      ).toBeLessThanOrEqual(0)
    }
    await page.getByTestId("character-section-edit").click()
    await page.getByTestId("character-section-form").waitFor()
    await check()
    await page.getByTestId("character-edit").click()
    await page.getByTestId("character-form").waitFor()
    await check()
    await page.close()
  })

  it.each([
    [1440, "/characters"],
    [375, ""]
  ])("is created at %ipx from /my/worlds/[id]%s, and then listed", async (width, from) => {
    const name = `Tobin ${width}`
    const page = await open(gm, width, `/my/worlds/${world.id}${from}`)
    await page.getByTestId("character-new").click()
    await page.getByTestId("character-name").fill(name)
    await page
      .getByTestId("character-portrait-file")
      .setInputFiles({ name: "portrait.png", mimeType: "image/png", buffer: PNG })
    await page.getByTestId("character-portrait-remove").waitFor()
    await page.getByTestId("character-save").click()

    await page.waitForURL("**/my/characters/*")
    await page.getByRole("heading", { level: 1, name }).waitFor()
    await page.getByTestId("character-status").getByText("Private").waitFor()
    const id = Number(new URL(page.url()).pathname.split("/").at(-1))
    expect(await portraitFiles(id)).toHaveLength(1)

    await page.getByRole("link", { name: "Characters", exact: true }).click()
    await page.waitForURL(`**/my/worlds/${world.id}/characters`)
    await page.getByTestId("characters-search").fill(name)
    await expect.poll(() => page.getByTestId("character-row").count()).toBe(1)
    await page.getByTestId("character-row").getByRole("link", { name }).click()
    await page.waitForURL(`**/my/characters/${id}`)
    await page.close()
    await removePortraitFiles(id)
  })

  it.each([1440, 375])("goes from the first draft to the bin at %ipx", async (width) => {
    const name = `Hask ${width}`
    const page = await open(gm, width, `/my/worlds/${world.id}`)
    const fits = async (shown = page) =>
      expect(
        await shown.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      ).toBeLessThanOrEqual(0)
    const titles = (shown = page) =>
      shown.getByTestId("character-section").getByRole("heading").allTextContents()

    await page.getByTestId("character-new").click()
    await page.getByTestId("character-name").fill(name)
    await page
      .getByTestId("character-portrait-file")
      .setInputFiles({ name: "portrait.png", mimeType: "image/png", buffer: PNG })
    await page.getByTestId("character-portrait-remove").waitFor()
    await page.getByTestId("character-public").click()
    const death = page.getByTestId("character-death")
    await death.getByRole("button").first().click()
    await page.getByRole("button", { name: "17", exact: true }).click()
    await page.keyboard.press("Escape")
    await death.getByTestId("character-date-hide").click()
    expect(await page.getByTestId("character-on-calendar").textContent()).toContain(
      "The death shows on the calendar."
    )
    await fits()
    await page.getByTestId("character-save").click()
    await page.waitForURL("**/my/characters/*")
    const id = Number(new URL(page.url()).pathname.split("/").at(-1))
    await page.getByTestId("character-date-hidden").waitFor()
    const died = (await page.getByTestId("character-died").textContent())!
    expect(died).toContain("17 ")

    for (const [title, isPrivate] of [
      ["Story", false],
      ["Secrets", true],
      ["Allies", false]
    ] as const) {
      await page.getByTestId("character-section-add").click()
      const form = page.getByTestId("character-section-form")
      await form.getByTestId("character-section-title").fill(title)
      await form.locator(".ProseMirror").fill(`About ${title}.`)
      if (isPrivate) await form.getByTestId("character-section-hidden").click()
      await form.getByTestId("character-section-save").click()
      await form.waitFor({ state: "detached" })
    }
    await page.getByTestId("character-section-menu").nth(2).click()
    await page.getByTestId("character-section-up").click()
    await expect.poll(() => titles()).toEqual(["Story", "Allies", "Secrets"])
    await fits()

    const { data: stored } = await admin.from("characters").select("short_id").eq("id", id).single()
    const link = `/characters/${stored!.short_id}`
    const visitor = await open(null, width, link)
    await visitor.getByRole("heading", { level: 1, name }).waitFor()
    expect(await titles(visitor)).toEqual(["Story", "Allies"])
    expect(await visitor.getByTestId("character-portrait").locator("img").count()).toBe(1)
    const seen = await visitor.content()
    for (const secret of ["About Secrets", "Died", "hiddenDeath"]) {
      expect(seen).not.toContain(secret)
    }
    await fits(visitor)

    await page.getByTestId("character-edit").click()
    await page.getByTestId("character-name").fill(`${name}, retired`)
    await page.getByTestId("character-save").click()
    await page.getByRole("heading", { level: 1, name: `${name}, retired` }).waitFor()
    await visitor.reload()
    await visitor.getByRole("heading", { level: 1, name: `${name}, retired` }).waitFor()

    await page.getByTestId("character-delete").click()
    await page.getByTestId("character-delete-confirm").click()
    await page.waitForURL(`**/my/worlds/${world.id}`)
    expect(await portraitFiles(id)).toEqual([])
    await visitor.reload()
    await visitor.getByRole("heading", { name: "Character not found" }).waitFor()
    await Promise.all([page.close(), visitor.close()])
  })

  it("sorts characters by category, from the first category to its deletion", async () => {
    const isle = await createWorld(gm)
    const [mira, orsel, perle] = await Promise.all(
      ["Mira", "Orsel", "Perle"].map((name) => createCharacter(isle.id, name))
    )
    const page = await open(gm, 1440, `/my/worlds/${isle.id}/characters`)
    const visitor = await open(null, 1440, `/characters/${orsel!.short_id}`)
    const row = (name: string) => page.getByTestId("character-row").filter({ hasText: name })
    const option = (name: string) =>
      page.getByTestId("character-category-option").filter({ hasText: name })
    const groups = () =>
      page
        .getByTestId("characters-group")
        .evaluateAll((elements) =>
          elements.map((element) => [
            element.querySelector("h2")!.textContent!.trim(),
            ...[...element.querySelectorAll('[data-testid="character-row-name"]')].map((name) =>
              name.textContent!.trim()
            )
          ])
        )
    const saveCategories = async () => {
      await page.getByTestId("character-categories-save").click()
      await page.getByTestId("character-categories-form").waitFor({ state: "detached" })
    }
    const toggle = (name: string) =>
      page.getByTestId("category-item").filter({ hasText: name }).getByTestId("category-toggle")

    await visitor.getByRole("heading", { level: 1, name: "Orsel" }).waitFor()

    await page.getByTestId("character-categories").click()
    for (const name of ["Sailors", "Merchants"]) {
      await page.getByTestId("new-category-name").fill(name)
      await page.getByTestId("add-category").click()
    }
    await saveCategories()

    await row("Perle").getByTestId("character-row-edit").click()
    await page.getByTestId("character-category-add").click()
    for (const name of ["Merchants", "Sailors"]) await option(name).click()
    await page.keyboard.press("Escape")
    await page.getByTestId("character-category-options").waitFor({ state: "detached" })
    await page.getByTestId("character-save").click()
    await page.getByTestId("character-form").waitFor({ state: "detached" })
    await expect.poll(groups).toEqual([
      ["No category", "Mira", "Orsel"],
      ["Merchants", "Perle"],
      ["Sailors", "Perle"]
    ])

    for (const name of ["Mira", "Orsel", "Perle"]) {
      await row(name).first().getByTestId("character-row-select").click()
    }
    await page.getByTestId("characters-bulk-edit").click()
    await option("Merchants").click()
    await option("Sailors").click()
    await option("Sailors").click()
    await page.getByTestId("bulk-save").click()
    await page.getByTestId("characters-bulk-form").waitFor({ state: "detached" })
    await expect.poll(groups).toEqual([["Merchants", "Mira", "Orsel", "Perle"]])
    expect(await page.getByTestId("characters-bulk-bar").count()).toBe(0)

    await row("Orsel").getByTestId("character-row-select").click()
    await page.getByTestId("characters-bulk-edit").click()
    await option("Sailors").click()
    await page.getByTestId("bulk-save").click()
    await page.getByTestId("characters-bulk-form").waitFor({ state: "detached" })
    const both = [
      ["Merchants", "Mira", "Orsel", "Perle"],
      ["Sailors", "Orsel"]
    ]
    await expect.poll(groups).toEqual(both)
    await visitor.reload()
    await visitor.getByRole("heading", { level: 1, name: "Orsel" }).waitFor()
    await visitor.getByText("Sailors").waitFor()

    await page.getByTestId("character-categories").click()
    await toggle("Sailors").click()
    await page.getByTestId("category-hidden").click()
    await saveCategories()
    await expect.poll(() => page.getByTestId("character-row-private").count()).toBe(2)
    expect(await groups()).toEqual(both)
    await visitor.reload()
    await visitor.getByRole("heading", { name: "Character not found" }).waitFor()

    await page.getByTestId("character-categories").click()
    await page
      .getByTestId("category-item")
      .filter({ hasText: "Sailors" })
      .getByTestId("category-delete")
      .click()
    await page.getByTestId("character-categories-lost").waitFor()
    await saveCategories()
    await expect.poll(groups).toEqual([["Merchants", "Mira", "Orsel", "Perle"]])
    await visitor.reload()
    await visitor.getByRole("heading", { level: 1, name: "Orsel" }).waitFor()
    await visitor.getByText("Merchants").waitFor()

    const { data } = await admin.from("characters").select("id").eq("world_id", isle.id)
    expect(data!.map(({ id }) => id).sort()).toEqual([mira!.id, orsel!.id, perle!.id].sort())
    await Promise.all([page.close(), visitor.close()])
  })

  it("hides a category for one character, and leaves it on another", async () => {
    const isle = await createWorld(gm)
    const [traders, rebels] = await Promise.all(
      ["Traders", "Rebels"].map((name) => createCharacterCategory(isle.id, name))
    )
    const [joss, mira] = await Promise.all([
      createCharacter(isle.id, "Joss", { categoryIds: [traders!.id, rebels!.id] }),
      createCharacter(isle.id, "Mira", { categoryIds: [rebels!.id] })
    ])
    const [page, onJoss, onMira] = await Promise.all([
      open(gm, 1440, `/my/worlds/${isle.id}/characters`),
      open(null, 1440, `/characters/${joss!.short_id}`),
      open(null, 1440, `/characters/${mira!.short_id}`)
    ])
    const inRebels = (name: string) =>
      page
        .getByTestId("characters-group")
        .filter({ has: page.getByRole("heading", { name: "Rebels" }) })
        .getByTestId("character-row")
        .filter({ hasText: name })
    const eye = (action: string) => page.getByRole("button", { name: action })
    const openForm = async () => {
      await inRebels("Joss").getByTestId("character-row-edit").click()
      await page.getByTestId("character-form").waitFor()
    }
    const categories = (visitor: typeof page) =>
      visitor.getByTestId("character-category").innerText()

    expect(await categories(onJoss)).toContain("Rebels")
    await openForm()
    await eye("Hide Rebels from visitors").click()
    await page.getByTestId("character-save").click()
    await page.getByTestId("character-form").waitFor({ state: "detached" })

    await inRebels("Joss").getByTestId("character-row-secret").waitFor()
    expect(await inRebels("Mira").getByTestId("character-row-secret").count()).toBe(0)
    await Promise.all([onJoss.reload(), onMira.reload()])
    expect(await categories(onJoss)).toContain("Traders")
    expect(await onJoss.content()).not.toContain("Rebels")
    expect(await onJoss.content()).not.toContain("Hidden from visitors")
    expect(await categories(onMira)).toContain("Rebels")

    await openForm()
    await eye("Show Rebels to visitors").waitFor()
    await page.keyboard.press("Escape")
    await page.goto(url(`/my/characters/${joss!.id}`), { waitUntil: "hydration" })
    expect(await page.getByTestId("character-category-hidden").allInnerTexts()).toEqual([
      "Hidden from visitors"
    ])
    await Promise.all([page, onJoss, onMira].map((one) => one.close()))
  })

  it("shows a character whose private category is hidden on them, at 375px", async () => {
    const isle = await createWorld(gm)
    await createCharacterCategory(isle.id, "super traitors", { hidden: true })
    const joss = await createCharacter(isle.id, "Joss")
    const [page, visitor] = await Promise.all([
      open(gm, 375, `/my/characters/${joss.id}`),
      open(null, 1440, `/characters/${joss.short_id}`)
    ])
    const note = page.getByTestId("character-category-private")
    const save = async () => {
      await page.getByTestId("character-save").click()
      await page.getByTestId("character-form").waitFor({ state: "detached" })
      await visitor.reload()
    }
    const openForm = async () => {
      await page.getByTestId("character-edit").click()
      await page.getByTestId("character-form").waitFor()
    }

    await openForm()
    await page.getByTestId("character-category-add").click()
    await page.getByTestId("character-category-option").click()
    await page.keyboard.press("Escape")
    await note.waitFor()
    await save()
    await visitor.getByRole("heading", { name: "Character not found" }).waitFor()

    await openForm()
    await page.getByRole("button", { name: "Hide Super traitors from visitors" }).click()
    await note.waitFor({ state: "detached" })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    ).toBeLessThanOrEqual(0)
    await save()
    await visitor.getByRole("heading", { level: 1, name: "Joss" }).waitFor()
    expect((await visitor.content()).toLowerCase()).not.toContain("super traitors")
    await Promise.all([page.close(), visitor.close()])
  })

  it.each([1440, 375])(
    "links a character to others, to a category and to an event at %ipx",
    async (width) => {
      const isle = await createWorld(gm)
      const [mira] = await Promise.all([
        createCharacter(isle.id, "Mira Voss"),
        createCharacter(isle.id, "Ilse Voss"),
        createCharacter(isle.id, "Tobin Sel"),
        createCharacterCategory(isle.id, "rebels", { color: "violet" })
      ])
      const page = await open(gm, width, `/my/characters/${mira!.id}`)
      const form = page.getByTestId("character-relationship-form")
      const add = async (target: string, name: string, hidden = false) => {
        await page.getByTestId("character-relationship-add").click()
        await page.getByTestId("character-relationship-search").fill(target)
        await page.getByTestId("character-relationship-option").click()
        await page.getByTestId("character-relationship-field").fill(name)
        if (hidden) await page.getByTestId("character-relationship-hidden").click()
        await page.getByTestId("character-relationship-save").click()
        await form.waitFor({ state: "detached" })
      }
      const lines = async (from: typeof page) =>
        (await from.getByTestId("character-relationship").allInnerTexts()).map((line) =>
          line.split("\n").filter(Boolean)
        )

      await page.getByTestId("character-relationship-add").click()
      await page.getByTestId("character-relationship-option").first().waitFor()
      expect(await violations(page, '[role="alertdialog"]')).toEqual([])
      await page.getByTestId("character-relationship-cancel").click()
      await form.waitFor({ state: "detached" })

      await add("ilse", "big sister")
      await add("tobin", "blackmails her", true)
      await add("reb", "supporter")
      const all = [
        ["Ilse Voss", "big sister"],
        ["Tobin Sel", "blackmails her", "Hidden from visitors"],
        ["Rebels", "supporter"]
      ]
      expect(await lines(page)).toEqual(all)
      await page.goto(page.url(), { waitUntil: "hydration" })
      expect(await lines(page)).toEqual(all)

      const visitor = await open(null, width, `/characters/${mira!.short_id}`)
      expect(await lines(visitor)).toEqual([all[0], all[2]])
      expect(await visitor.content()).not.toContain("blackmails")
      expect(await visitor.content()).not.toContain("Tobin")
      await visitor.getByRole("link", { name: "Ilse Voss" }).click()
      await visitor.getByRole("heading", { level: 1, name: "Ilse Voss" }).waitFor()
      expect(await visitor.getByTestId("character-relationships").count()).toBe(0)

      await page.getByTestId("character-relationship-menu").nth(1).click()
      await page.getByTestId("character-relationship-toggle").click()
      await expect.poll(() => page.getByTestId("character-relationship-mark").count()).toBe(0)
      await page.getByTestId("character-relationship-menu").first().click()
      await page.getByTestId("character-relationship-delete").click()
      await page
        .getByTestId("character-delete-dialog")
        .getByRole("button", { name: "Delete" })
        .click()
      await expect.poll(() => page.getByTestId("character-relationship").count()).toBe(2)
      await visitor.goto(url(`/characters/${mira!.short_id}`), { waitUntil: "hydration" })
      expect(await lines(visitor)).toEqual([all[1]!.slice(0, 2), all[2]])

      await page.getByTestId("character-relationship-add").click()
      await page.getByTestId("character-relationship-tab-events").click()
      await page.getByRole("link", { name: "its calendars" }).waitFor()
      await page.getByTestId("character-relationship-cancel").click()
      await form.waitFor({ state: "detached" })
      await createEvent((await createCalendar(isle.id)).id, "Siege", { day: 3, month: 1, year: 5 })
      await page.getByTestId("character-relationship-add").click()
      await page.getByTestId("character-relationship-tab-events").click()
      await page.getByTestId("character-relationship-option").filter({ hasText: "Siege" }).click()
      await page.getByTestId("character-relationship-field").fill("wounded")
      await page.getByTestId("character-relationship-save").click()
      await form.waitFor({ state: "detached" })
      expect(await lines(page)).toEqual([["Siege", "wounded", "3 Secundo 5"]])
      await visitor.goto(url(`/characters/${mira!.short_id}`), { waitUntil: "hydration" })
      await visitor.getByTestId("character-relationships-tab-events").click()
      expect(await lines(visitor)).toEqual([["Siege", "wounded", "3 Secundo 5"]])
      await Promise.all([page.close(), visitor.close()])
    }
  )

  it.each([1440, 375])("passes axe with a selection and its dialog at %ipx", async (width) => {
    const isle = await createWorld(gm)
    const secret = await createCharacterCategory(isle.id, "traitors", { hidden: true })
    await Promise.all([
      createCharacter(isle.id, "Hask", { categoryIds: [secret.id] }),
      createCharacter(isle.id, "Mira")
    ])
    const page = await open(gm, width, `/my/worlds/${isle.id}/characters`)
    const check = async (scope?: string) => {
      expect(await violations(page, scope)).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      ).toBeLessThanOrEqual(0)
    }
    await page.getByTestId("characters-select-all").click()
    await page.getByTestId("characters-bulk-bar").waitFor()
    await check()
    await page.getByTestId("characters-bulk-edit").click()
    await page.getByTestId("bulk-visibility-public").click()
    await page.getByTestId("bulk-stays-private").waitFor()
    await check('[role="dialog"]')
    await page.close()
  })

  it("saves the details and a portrait from the dialog", async () => {
    const page = await open(gm)
    await page.getByTestId("character-add-portrait").click()
    await page.getByTestId("character-pronouns-field").fill("en:he/him, fr:il/lui")
    await page.getByTestId("character-description").fill("Harbour captain")
    await page
      .getByTestId("character-portrait-file")
      .setInputFiles({ name: "portrait.png", mimeType: "image/png", buffer: PNG })
    await page.getByTestId("character-portrait-remove").waitFor()
    await page.getByTestId("character-save").click()
    await page.getByTestId("character-form").waitFor({ state: "detached" })

    await expect
      .poll(() => page.getByTestId("character-summary").textContent())
      .toContain("Harbour captain")
    expect(await page.getByTestId("character-pronouns").locator("dd").innerText()).toBe("he/him")
    for (const [lang, shown] of [
      ["en", "he/him</dd>"],
      ["fr", "il/lui</dd>"]
    ] as const) {
      const html = await (
        await fetch(url(`/characters/${character.short_id}`), {
          headers: { cookie: `tttools_lang=${lang}` }
        })
      ).text()
      expect(html).toContain(shown)
    }
    expect(await portraitFiles(character.id)).toHaveLength(1)
    expect(
      await page.getByTestId("character-portrait").locator("img").getAttribute("src")
    ).toContain(`/character-portraits/${character.id}/`)
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-testid")))
      .toBe("character-edit")
    await page.close()
  })

  it("keeps its dates when Enter saves the form, new or edited", async () => {
    const page = await open(gm, 1440, `/my/worlds/${world.id}/characters`)
    const storedDates = async (id: number) =>
      (await admin.from("characters").select("name, birth, death").eq("id", id).single()).data

    await page.getByTestId("character-new").click()
    await page.getByTestId("character-name").fill("Enid")
    for (const [date, day] of [
      ["birth", "3"],
      ["death", "17"]
    ] as const) {
      await page.getByTestId(`character-${date}`).getByRole("button").first().click()
      const dayButton = page.getByRole("button", { name: day, exact: true })
      await dayButton.click()
      await page.keyboard.press("Escape")
      await dayButton.waitFor({ state: "detached" })
    }
    await page.getByTestId("character-name").press("Enter")
    await page.waitForURL("**/my/characters/*")
    const id = Number(new URL(page.url()).pathname.split("/").at(-1))
    const created = await storedDates(id)
    expect(created).toMatchObject({ name: "Enid", birth: { day: 3 }, death: { day: 17 } })

    await page.getByTestId("character-edit").click()
    await page.getByTestId("character-name").fill("Enid Marrow")
    await page.getByTestId("character-name").press("Enter")
    await page.getByTestId("character-form").waitFor({ state: "detached" })
    expect(await storedDates(id)).toEqual({ ...created, name: "Enid Marrow" })
    await page.close()
    await admin.from("characters").delete().eq("id", id)
  })

  it.each([1440, 375])("gives the focus back when its form is cancelled at %ipx", async (width) => {
    const page = await open(gm, width)
    const focused = () => page.evaluate(() => document.activeElement?.getAttribute("data-testid"))
    const cancel = async () => {
      await page.getByTestId("character-form").waitFor()
      await expect.poll(focused).toBe("character-name")
      await page
        .getByTestId("character-form")
        .getByRole("button", { name: "Cancel", exact: true })
        .click()
      await page.getByTestId("character-form").waitFor({ state: "detached" })
    }
    for (let turn = 0; turn < 2; turn++) {
      await page.getByTestId("character-edit").click()
      await cancel()
      await expect.poll(focused).toBe("character-edit")
    }

    await page.goto(url(`/my/worlds/${world.id}/characters`), { waitUntil: "hydration" })
    await page.getByTestId("character-new").click()
    await cancel()
    await expect.poll(focused).toBe("character-new")
    await page.close()
  })

  it("says an address that is not a number is not found", async () => {
    const page = await open(gm, 1440, "/my/characters/abc")
    await page.getByTestId("character-not-found").waitFor()
    await page.goto(url("/my/worlds/abc/characters"), { waitUntil: "hydration" })
    await page.getByTestId("world-not-found").waitFor()
    await page.close()
  })

  it("offers its public link only while visitors can open it", async () => {
    const page = await open(gm)
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"])
    await page.getByTestId("character-copy-link").click()
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toMatch(new RegExp(`/characters/${character.short_id}$`))

    await admin.from("characters").update({ hidden: true }).eq("id", character.id)
    await page.reload()
    await page.getByTestId("character-status").getByText("Private").waitFor()
    expect(await page.getByTestId("character-copy-link").count()).toBe(0)
    await page.close()
  })

  it("saves a section when Enter is pressed in its title", async () => {
    const section = await createSection(character.id, "Voyages", { content: "<p>Up north.</p>" })
    const page = await open(gm)
    await page.getByTestId("character-section-edit").last().click()
    const form = page.getByTestId("character-section-form")
    await form.locator(".ProseMirror").waitFor()
    await form.getByTestId("character-section-title").fill("Journeys")
    await form.getByTestId("character-section-title").press("Enter")
    await form.waitFor({ state: "detached" })
    const { data } = await admin
      .from("character_sections")
      .select("title, content")
      .eq("id", section.id)
      .single()
    expect(data).toEqual({ title: "Journeys", content: "<p>Up north.</p>" })
    await page.close()
    await admin.from("character_sections").delete().eq("id", section.id)
  })

  it("asks before leaving a section that is not saved", async () => {
    const page = await open(gm)
    const toWorld = page.getByRole("link", { name: world.name })
    await page.getByTestId("character-section-edit").click()
    await page.getByTestId("character-section-title").fill("Her story")
    await toWorld.click()
    await page.getByTestId("character-stay").click()
    expect(new URL(page.url()).pathname).toBe(path())
    expect(await page.getByTestId("character-section-title").inputValue()).toBe("Her story")

    await toWorld.click()
    await page.getByTestId("character-leave").click()
    await page.waitForURL(`**/my/worlds/${world.id}`)
    await page.close()
  })

  it("is deleted with its portrait, and leads back to the world", async () => {
    const page = await open(gm)
    await page.getByTestId("character-delete").click()
    await page.getByTestId("character-delete-confirm").click()
    await page.waitForURL(`**/my/worlds/${world.id}`)
    const { data } = await admin.from("characters").select("id").eq("id", character.id)
    expect(data).toEqual([])
    expect(await portraitFiles(character.id)).toEqual([])
    await page.close()
  })
})
