import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  createCalendar,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"
import { subnav } from "../helpers/subnav"

type Page = Awaited<ReturnType<typeof createPage>>

/**
 * The calendar's date tools, in the sidebar from lg and in a sheet below: a date to navigate to
 * (and to link to), the way back to today, and relative math from that date.
 * The calendars have Primo (30 days), Secundo (28) and Tertio (31); today is 10 Secundo 5.
 */

const viewports = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 900, height: 900 },
  mobile: { width: 375, height: 800 }
}

describe("calendar date tools", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let published: { id: number; short_id: string; name: string }
  let draft: { id: number; short_id: string }
  let longNamed: { id: number; short_id: string }

  beforeAll(async () => {
    gm = await createUser("Date tools GM")
    const worldId = (await createWorld(gm)).id
    published = await createCalendar(worldId)
    draft = await createCalendar(worldId, "draft")
    longNamed = await createCalendar(worldId, "published", {
      name: `Chroniques de la Côte ${"brisée".repeat(12)}`
    })
  })
  afterAll(() => deleteUser(gm))

  /** Opens `path` (the published calendar's public page by default) as a guest, or as `user` */
  async function load(
    path = `/calendars/${published.short_id}`,
    viewport = viewports.desktop,
    user?: TestUser
  ) {
    const page = await createPage(undefined, { viewport })
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...(user?.cookies.map((c) => ({ ...c, url: url("/") })) ?? [])
      ])
    await page.goto(url(path), { waitUntil: "hydration" })
    await page.waitForLoadState("networkidle")
    return page
  }

  const tools = (page: Page) => page.getByTestId("calendar-sidebar")
  const heading = (page: Page) => page.locator("h1").first()
  const openTab = (page: Page, tab: "date" | "math") =>
    page.getByTestId(`calendar-sidebar-tab-${tab}`).click()

  it("shows a guest the calendar's tools in the sidebar, Today among them", async () => {
    const page = await load()

    await expect.poll(() => tools(page).isVisible()).toBe(true)
    expect(await page.getByTestId("calendar-sidebar-name").textContent()).toContain(published.name)
    expect(await page.getByTestId("calendar-sidebar-draft-hint").count()).toBe(0)
    // The menu's old Today button is gone: the sidebar's is the only one
    const today = page.getByRole("button", { name: "Today", exact: true })
    expect(await today.count()).toBe(1)
    expect(await today.getAttribute("data-testid")).toBe("calendar-sidebar-jump-today")
    // The tools have their own way in only below lg
    expect(await page.getByTestId("calendar-sidebar-open").isVisible()).toBe(false)
    await page.close()
  })

  it("navigates to the date picked, which a day clicked in the calendar sets too", async () => {
    const page = await load()
    await tools(page).waitFor()

    await page.getByTestId("sidebar-date-day-next").click()
    await page.getByTestId("sidebar-date-day-next").click()
    await page.getByTestId("sidebar-date-month-next").click()
    expect(await page.getByTestId("sidebar-date-month").textContent()).toContain("Tertio")
    expect(await page.getByTestId("sidebar-date-day").textContent()).toContain("Day 12")
    // Nothing moves until the jump
    expect(await subnav(page).viewed.textContent()).toContain("Secundo 5")

    await page.getByTestId("calendar-sidebar-jump-date").click()
    await expect.poll(() => subnav(page).viewed.textContent()).toContain("Tertio 5")
    expect(await heading(page).textContent()).toContain("12 Tertio 5")
    expect(new URL(page.url()).search).toBe("?day=12&month=2&year=5")

    await page.locator(".tile button > span", { hasText: /^20$/ }).click()
    await expect.poll(() => page.getByTestId("sidebar-date-day").textContent()).toContain("Day 20")
    await page.close()
  })

  it("copies a link that opens on the date, selected and in the sidebar", async () => {
    const page = await load()
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"])
    await tools(page).waitFor()

    await page.getByTestId("sidebar-date-year").fill("7")
    await page.getByTestId("calendar-sidebar-copy-url").click()
    await expect
      .poll(() => page.getByText("Link to 10 Secundo 7 copied").first().isVisible())
      .toBe(true)
    const link = await page.evaluate(() => navigator.clipboard.readText())
    expect(link).toBe(url(`/calendars/${published.short_id}?day=10&month=1&year=7`))
    await page.close()

    const opened = await load(new URL(link).pathname + new URL(link).search)
    expect(await heading(opened).textContent()).toContain("10 Secundo 7")
    expect(await subnav(opened).viewed.textContent()).toContain("Secundo 7")
    await tools(opened).waitFor()
    expect(await opened.getByTestId("sidebar-date-year").inputValue()).toBe("7")
    await opened.close()
  })

  it("works out a date from the sidebar's, and jumps to it or works on from it", async () => {
    const page = await load()
    await tools(page).waitFor()
    await openTab(page, "math")

    await page.getByTestId("sidebar-math-amount").fill("30")
    const result = page.getByTestId("sidebar-math-result")
    await expect.poll(() => result.textContent()).toContain("12 Tertio 5")

    await page.getByTestId("sidebar-math-jump").click()
    await expect.poll(() => heading(page).textContent()).toContain("12 Tertio 5")
    expect(await page.getByTestId("sidebar-math-start").textContent()).toContain("10 Secundo 5")

    await page.getByTestId("sidebar-math-use").click()
    await expect
      .poll(() => page.getByTestId("sidebar-math-start").textContent())
      .toContain("12 Tertio 5")
    expect(await result.textContent()).toContain("11 Primo 6")
    await page.close()
  })

  it("brings the view back to today", async () => {
    const page = await load()
    await tools(page).waitFor()
    await subnav(page).futureFar.click()
    await expect.poll(() => subnav(page).viewed.textContent()).toContain("Secundo 6")

    await page.getByTestId("calendar-sidebar-jump-today").click()
    await expect.poll(() => subnav(page).viewed.textContent()).toContain("Secundo 5")
    expect(await heading(page).textContent()).toContain("10 Secundo 5")
    expect(await page.getByTestId("calendar-sidebar-jump-today").isDisabled()).toBe(true)
    await page.close()
  })

  async function jumpFromSheet(page: Page, width: number) {
    const sheet = page.getByRole("dialog")
    await expect.poll(() => sheet.getByTestId("calendar-sidebar").isVisible()).toBe(true)
    const box = (await sheet.boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(width)

    await sheet.getByTestId("sidebar-date-day-next").click()
    await sheet.getByTestId("calendar-sidebar-jump-date").click()
    await expect.poll(() => sheet.count()).toBe(0)
    expect(await heading(page).textContent()).toContain("11 Secundo 5")
  }

  for (const width of ["tablet", "mobile"] as const) {
    it(`opens the tools in a sheet on a visitor's ${width}, which a jump closes`, async () => {
      const page = await load(undefined, viewports[width])
      expect(await tools(page).count()).toBe(0)

      await page.getByTestId("calendar-sidebar-open").click()
      await jumpFromSheet(page, viewports[width].width)
      await page.close()
    })
  }

  for (const width of ["desktop", "tablet", "mobile"] as const) {
    it(`wraps a calendar's long name on ${width}`, async () => {
      const page = await load(`/calendars/${longNamed.short_id}`, viewports[width])
      if (width !== "desktop") await page.getByTestId("calendar-sidebar-open").click()
      await tools(page).waitFor()

      const extra = await tools(page).evaluate((e) => {
        let widest = 0
        for (let box: Element | null = e; box; box = box.parentElement)
          widest = Math.max(widest, box.scrollWidth - box.clientWidth)
        return widest
      })
      expect(extra, "sideways scroll").toBeLessThanOrEqual(0)
      await page.close()
    })
  }

  it("keeps the button for a GM on their calendar's public page", async () => {
    const page = await load(undefined, viewports.mobile, gm)

    await page.getByTestId("calendar-sidebar-open").click()
    await jumpFromSheet(page, viewports.mobile.width)
    await page.close()
  })

  it("opens the tools with the menu on the GM's mobile, without a button of their own", async () => {
    const page = await load(`/my/calendars/${published.id}`, viewports.mobile, gm)
    expect(await tools(page).count()).toBe(0)
    expect(await page.getByTestId("calendar-sidebar-open").isVisible()).toBe(false)

    await page.getByRole("button", { name: "Menu", exact: true }).click()
    await jumpFromSheet(page, viewports.mobile.width)
    await page.close()
  })

  it("tells the GM only they can open a draft's link, which is the public page's", async () => {
    const page = await load(`/my/calendars/${draft.id}`, viewports.desktop, gm)
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"])
    await tools(page).waitFor()

    expect(await page.getByTestId("calendar-sidebar-draft-hint").textContent()).toContain(
      "Only you can open this link until the calendar and its world are public."
    )
    await page.getByTestId("calendar-sidebar-copy-url").click()
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe(url(`/calendars/${draft.short_id}?day=10&month=1&year=5`))
    await page.close()
  })
})
