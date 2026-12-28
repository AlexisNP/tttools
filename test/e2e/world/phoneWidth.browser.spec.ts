import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import type { Locator, Page } from "playwright-core"
import {
  admin,
  createCalendar,
  createCharacter,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

const WIDTH = 375
const LONG_NAME = `Chroniques de la Côte ${"brisée".repeat(12)}`

describe("long names on a phone", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let worldId: number
  let calendarId: number
  let characterId: number

  beforeAll(async () => {
    gm = await createUser("Phone GM")
    worldId = (await createWorld(gm)).id
    const { error } = await admin.from("worlds").update({ name: LONG_NAME }).eq("id", worldId)
    if (error) throw error
    calendarId = (await createCalendar(worldId, "published", { name: LONG_NAME })).id
    await createEvent(calendarId, "Alpha")
    characterId = (await createCharacter(worldId, LONG_NAME, { description: LONG_NAME })).id
  })
  afterAll(() => deleteUser(gm))

  async function open(path: string) {
    const page = await createPage(undefined, { viewport: { width: WIDTH, height: 800 } })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(path), { waitUntil: "hydration" })
    return page
  }

  const overflows = (element: Locator) =>
    element.evaluate((e) => {
      const range = document.createRange()
      range.selectNodeContents(e)
      const { left, right } = e.getBoundingClientRect()
      const text = range.getBoundingClientRect()
      return Math.round(Math.max(left - text.left, text.right - right))
    })

  async function expectFits(page: Page) {
    const dialog = page.getByRole("alertdialog")
    await dialog.waitFor()
    await page.waitForTimeout(200)
    const box = (await dialog.boundingBox())!
    expect.soft(box.x, "left edge").toBeGreaterThanOrEqual(0)
    expect.soft(box.x + box.width, "right edge").toBeLessThanOrEqual(WIDTH)
    expect
      .soft(await dialog.evaluate((e) => e.scrollWidth - e.clientWidth), "sideways scroll")
      .toBeLessThanOrEqual(0)
    return dialog
  }

  async function expectTitleClear(dialog: Locator) {
    const close = (await dialog.getByTitle("Close").boundingBox())!
    const right = await dialog
      .getByRole("heading")
      .first()
      .evaluate((e) => {
        const range = document.createRange()
        range.selectNodeContents(e)
        return range.getBoundingClientRect().right
      })
    expect.soft(right, "title under the close button").toBeLessThanOrEqual(close.x)
  }

  it("keeps a world's card and its dialogs on the screen", async () => {
    const page = await open("/my")
    const card = page.locator("li", { has: page.locator(`a[href$="/my/worlds/${worldId}"]`) })
    expect.soft(await overflows(card.getByRole("heading")), "card title").toBeLessThanOrEqual(0)

    await card.locator("a").focus()
    await card.getByTestId("world-card-edit").click()
    const edit = await expectFits(page)
    await expectTitleClear(edit)
    await edit.getByTitle("Close").click()
    await expect.poll(() => edit.count()).toBe(0)

    await card.locator("a").focus()
    await card.getByTestId("world-card-delete").click()
    await expectFits(page)
    await page.close()
  })

  it("keeps a calendar's card and its dialogs on the screen", async () => {
    const page = await open(`/my/worlds/${worldId}`)
    const card = page.locator(`#calendar-${calendarId}`)
    expect.soft(await overflows(card.getByRole("heading")), "card title").toBeLessThanOrEqual(0)

    await card.getByTestId("calendar-card-menu").click()
    await page.getByTestId("calendar-card-edit").click()
    const edit = await expectFits(page)
    await expectTitleClear(edit)
    await edit.getByTitle("Close").click()
    await expect.poll(() => edit.count()).toBe(0)

    await card.getByTestId("calendar-card-menu").click()
    await page.getByTestId("calendar-card-delete").click()
    await expectFits(page)
    await page.close()
  })

  it("wraps the breadcrumb instead of widening the page", async () => {
    for (const path of [
      `/my/worlds/${worldId}`,
      `/my/worlds/${worldId}/characters`,
      `/my/characters/${characterId}`,
      `/my/calendars/${calendarId}`,
      `/my/calendars/${calendarId}/events`,
      `/my/calendars/${calendarId}/events/orphans`
    ]) {
      const page = await open(path)
      const breadcrumb = page.getByRole("navigation", { name: "breadcrumb" })
      await breadcrumb.getByText("Chroniques").first().waitFor()
      const right = await breadcrumb.evaluate((e) => {
        const range = document.createRange()
        range.selectNodeContents(e)
        return range.getBoundingClientRect().right
      })
      expect.soft(right, `breadcrumb of ${path}`).toBeLessThanOrEqual(WIDTH)
      const extra = await breadcrumb.evaluate((e) => {
        let widest = 0
        for (let box: Element | null = e; box; box = box.parentElement)
          widest = Math.max(widest, box.scrollWidth - box.clientWidth)
        return widest
      })
      expect.soft(extra, `sideways scroll of ${path}`).toBeLessThanOrEqual(0)
      await page.close()
    }
  })

  it("keeps the creation dialogs on the screen", async () => {
    const page = await open("/my")
    await page.getByRole("button", { name: "Add a world" }).click()
    const world = await expectFits(page)
    await world.locator("#new-world-name").fill(LONG_NAME)
    await expect
      .poll(() => world.getByRole("heading").first().textContent())
      .toContain("Chroniques")
    await expectFits(page)
    await expectTitleClear(world)
    await page.close()

    const worldPage = await open(`/my/worlds/${worldId}`)
    await worldPage.getByRole("button", { name: "Add a calendar" }).click()
    await worldPage.getByTestId("template-blank").click()
    await expect.poll(() => worldPage.getByRole("tab").count()).toBeGreaterThan(0)
    await expectTitleClear(await expectFits(worldPage))
    await worldPage.close()

    const charactersPage = await open(`/my/worlds/${worldId}/characters`)
    const card = charactersPage.getByTestId("character-card")
    expect.soft(await overflows(card.getByRole("heading")), "card title").toBeLessThanOrEqual(0)
    await charactersPage.getByTestId("character-new").click()
    await charactersPage.getByTestId("character-public").click()
    await expectTitleClear(await expectFits(charactersPage))
    await charactersPage.close()
  })

  it("keeps the deletion of an event on the screen", async () => {
    const page = await open(`/my/calendars/${calendarId}`)
    await page.locator("button.event-button", { hasText: "Alpha" }).first().click()
    await page.getByRole("button", { name: "Event actions" }).click()
    await page.getByRole("option", { name: "Delete" }).click()
    await expectFits(page)
    await page.close()
  })
})
