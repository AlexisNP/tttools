import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  createCalendar,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

type Page = Awaited<ReturnType<typeof createPage>>

const desktop = { width: 1440, height: 900 }
const phone = { width: 375, height: 812 }

describe("sidebar of the signed-in pages", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let user: TestUser
  let worldId: number
  let calendarId: number

  beforeAll(async () => {
    user = await createUser("Sidebar user")
    worldId = (await createWorld(user)).id
    calendarId = (await createCalendar(worldId)).id
  })
  afterAll(() => deleteUser(user))

  async function load(path: string, viewport: typeof desktop) {
    const page = await createPage(undefined, { viewport })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...user.cookies.map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(path), { waitUntil: "hydration" })
    return page
  }

  const sidebar = (page: Page) => page.getByRole("navigation", { name: "Sidebar" })
  const footer = (page: Page) => page.getByTestId("public-footer")
  const overflow = (page: Page) =>
    page.evaluate(() => {
      const main = document.querySelector("main")!
      return main.scrollWidth - main.clientWidth
    })

  it("replaces the navbar on the projects and world pages, with the footer below", async () => {
    for (const [path, current] of [
      ["/my", "page"],
      [`/my/worlds/${worldId}`, null]
    ] as const) {
      const page = await load(path, desktop)

      expect(await page.locator("header [data-testid=navbar-menu-button]").count()).toBe(0)
      expect(await sidebar(page).getByRole("link").allTextContents()).toEqual(
        ["Home", "Explore", "About", "Projects"].map((name) => expect.stringContaining(name))
      )
      const projects = sidebar(page).getByRole("link", { name: "Projects" })
      expect(await projects.getAttribute("aria-current")).toBe(current)
      const colour = (name: string) =>
        sidebar(page)
          .getByRole("link", { name })
          .evaluate((link) => getComputedStyle(link).color)
      expect(await colour("Projects")).not.toBe(await colour("Explore"))

      const box = (await footer(page).boundingBox())!
      expect(Math.round(box.y + box.height)).toBeGreaterThanOrEqual(desktop.height)
      expect(await overflow(page)).toBe(0)
      await page.close()
    }
  })

  it("leaves a calendar the whole height, without the footer, on the way from the projects", async () => {
    const page = await load(`/my/worlds/${worldId}`, desktop)
    await page.locator(`a[href="/my/calendars/${calendarId}"]`).first().click()
    await page.waitForURL(`**/my/calendars/${calendarId}`)
    await page.getByTestId("calendar-sidebar").waitFor()

    expect(await footer(page).count()).toBe(0)
    expect(
      await page.evaluate(() => {
        const main = document.querySelector("main")!
        return main.scrollHeight - main.clientHeight
      })
    ).toBe(0)

    await sidebar(page).getByRole("link", { name: "Projects" }).click()
    await page.waitForURL("**/my")
    await footer(page).waitFor()
    await page.close()
  })

  it("opens as a sheet on a phone, and closes on the page it leads to", async () => {
    const page = await load("/my", phone)
    expect(await sidebar(page).isVisible()).toBe(false)
    expect(await overflow(page)).toBe(0)

    await page.getByRole("button", { name: "Menu" }).click()
    const sheet = page.getByRole("dialog")
    await sheet.getByRole("link", { name: "Explore" }).click()
    await page.waitForURL("**/explore")
    await expect.poll(() => sheet.count()).toBe(0)
    await page.close()
  })

  it("logs out from the projects page", async () => {
    const page = await load("/my", desktop)
    await sidebar(page).getByRole("button", { name: "Sidebar user" }).click()
    await page.getByRole("menuitem", { name: "Log out" }).click()
    await expect.poll(() => new URL(page.url()).pathname).toBe("/")
    await page.close()
  })
})
