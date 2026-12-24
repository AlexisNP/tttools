import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import { admin, createUser, createWorld, deleteUser, type TestUser } from "../helpers/supabase"
import { subnav } from "../helpers/subnav"

type Page = Awaited<ReturnType<typeof createPage>>

/**
 * Calendar templates, in a browser: "Add a calendar" opens the template chooser, whose search
 * narrows the templates down; a template's calendar is created at once, with sample events, and
 * opened; a blank calendar goes on in the creation form.
 */
describe("calendar templates", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let worldId: number

  beforeAll(async () => {
    gm = await createUser("Template GM")
    worldId = (await createWorld(gm, "draft")).id
  })
  afterAll(() => deleteUser(gm))

  async function openChooser({ width = 1440, lang = "en", world = worldId } = {}) {
    const page = await createPage(undefined, { viewport: { width, height: 900 } })
    page.setDefaultTimeout(15_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: lang, url: url("/") },
        ...gm.cookies.map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(`/my/worlds/${world}`), { waitUntil: "hydration" })
    // The card is covered by a transparent button that takes the click
    await page
      .locator("li", {
        has: page.getByText(/(Add (a|your first) calendar)|(Ajouter (un|votre premier) calendrier)/)
      })
      .locator("button")
      .first()
      .click()
    await page.getByTestId("template-blank").waitFor()
    return page
  }

  const shownTemplates = (page: Page) =>
    page
      .getByTestId("template-tile")
      .evaluateAll((tiles) => tiles.map((tile) => tile.getAttribute("data-template")))

  /** Chooses a template, and waits for its calendar's page */
  async function choose(page: Page, id: string) {
    await page.locator(`[data-template="${id}"]`).click()
    await page.waitForURL(/\/my\/calendars\/\d+$/)
    return Number(page.url().split("/").pop())
  }

  it("finds a template and opens its new calendar, moons and all", async () => {
    const page = await openChooser()
    expect(await shownTemplates(page)).toHaveLength(6)

    await page.getByTestId("template-search").fill("eberron")
    expect(await shownTemplates(page)).toEqual(["galifar"])
    const id = await choose(page, "galifar")

    await expect.poll(() => page.locator("h1").first().textContent()).toContain("1 Zarantyr 998 YK")
    expect(await page.getByRole("dialog").count()).toBe(0)
    await expect.poll(() => subnav(page).viewed.textContent()).toContain("Zarantyr 998")
    // Twelve moons over each day, beside its number
    await expect.poll(() => page.getByTestId("moons").first().getByTestId("moon").count()).toBe(12)

    const { data: stored } = await admin
      .from("calendars")
      .select("name, state, world_id")
      .eq("id", id)
      .single()
    expect(stored).toEqual({ name: "Galifar calendar", state: "draft", world_id: worldId })
    await page.close()
  })

  it("fills the calendar with sample events, the GM's notes for the GM only", async () => {
    const published = await createWorld(gm, "published")
    const page = await openChooser({ world: published.id })
    await page.getByTestId("template-search").fill("eberron")
    const id = await choose(page, "galifar")

    // Today, 1 Zarantyr 998 YK: the first session, private, and a holiday later in the month
    const tile = (title: string) => page.locator("button.event-button", { hasText: title })
    await expect.poll(() => tile("Session 1").count()).toBe(1)
    expect(await tile("Rebirth Eve").count()).toBe(1)
    const { count } = await admin
      .from("calendar_events")
      .select("id", { count: "exact", head: true })
      .eq("calendar_id", id)
    expect(count).toBe(14)
    await page.close()

    // Once the GM publishes the calendar, visitors see the holidays, not the GM's notes
    const { data: calendar } = await admin
      .from("calendars")
      .update({ state: "published" })
      .eq("id", id)
      .select("short_id")
      .single()
    const visitor = await createPage(undefined, { viewport: { width: 1440, height: 900 } })
    await visitor.context().addCookies([{ name: "tttools_lang", value: "en", url: url("/") }])
    await visitor.goto(url(`/calendars/${calendar!.short_id}`), { waitUntil: "hydration" })
    const visitorTile = (title: string) =>
      visitor.locator("button.event-button", { hasText: title })
    await expect.poll(() => visitorTile("Rebirth Eve").count()).toBe(1)
    expect(await visitorTile("Session 1").count()).toBe(0)
    await visitor.close()
  })

  it("writes the calendar in the user's language, starting today", async () => {
    const page = await openChooser({ lang: "fr" })

    await page.getByTestId("template-search").fill("gregorien")
    expect(await shownTemplates(page)).toEqual(["gregorian"])
    await choose(page, "gregorian")

    const now = new Date()
    const month = new Intl.DateTimeFormat("fr", { month: "long" }).format(now)
    await expect
      .poll(() => subnav(page).viewed.textContent())
      .toContain(`${month.charAt(0).toUpperCase()}${month.slice(1)} ${now.getFullYear()}`)
    await expect.poll(() => page.getByText("Calendrier grégorien").count()).toBeGreaterThan(0)
    await page.close()
  })

  it("invents a calendar each time", async () => {
    const page = await openChooser()

    await page.getByTestId("template-search").fill("random")
    const id = await choose(page, "random")

    const { data: stored } = await admin.from("calendars").select("name").eq("id", id).single()
    expect(stored!.name).toMatch(/^Calendar of [A-Z]/)
    await expect.poll(() => page.getByText(stored!.name).count()).toBeGreaterThan(0)
    await page.close()
  })

  it("goes on in the creation form for a blank calendar, and closes when asked", async () => {
    const page = await openChooser()

    await page.getByTestId("template-blank").click()
    const form = page.getByRole("alertdialog")
    await expect.poll(() => form.locator("#new-calendar-name").isVisible()).toBe(true)
    // The chooser closes as the form opens
    await expect.poll(() => page.getByTestId("template-search").count()).toBe(0)
    await form.getByRole("button", { name: "Cancel" }).click()
    await expect.poll(() => form.isVisible()).toBe(false)

    await page
      .locator("li", { has: page.getByText(/Add (a|your first) calendar/) })
      .locator("button")
      .first()
      .click()
    await page.getByTestId("template-search").fill("harptos")
    await page.keyboard.press("Escape")
    await expect.poll(() => page.getByRole("dialog").count()).toBe(0)
    expect(page.url()).toContain(`/my/worlds/${worldId}`)
    await page.close()
  })

  it("fits phones, and shows the moons under the day numbers there", async () => {
    const page = await openChooser({ width: 375 })
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
      )
    ).toBe(true)
    const dialog = page.getByRole("dialog")
    expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true
    )

    await page.getByTestId("template-search").fill("harptos")
    await choose(page, "harptos")

    // Ten days a week leave no room beside the number: the moon goes under it
    const day = page.locator(".tile", {
      has: page.locator("button > span:first-child", { hasText: /^1$/ })
    })
    await expect.poll(() => day.first().getByTestId("moon").count()).toBe(1)
    const place = await day.first().evaluate((tile) => {
      const number = tile.querySelector("button > span:first-child")!.getBoundingClientRect()
      const moon = tile.querySelector('[data-testid="moon"]')!.getBoundingClientRect()
      return { below: moon.top >= number.bottom, width: moon.width }
    })
    expect(place.below).toBe(true)
    expect(place.width).toBeGreaterThan(4)
    await page.close()
  })
})
