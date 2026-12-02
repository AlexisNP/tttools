import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import { admin, createUser, createWorld, deleteUser, uid, type TestUser } from "./helpers/supabase"

/**
 * Seasons, in a browser: a calendar of Primo, Secundo, Tertio and Quarto, with spring (lime)
 * from Secundo and winter (no colour) from Quarto, running on into the next year. Today is 10 Secundo 5.
 */
describe("seasons", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let worldId: number
  let shortId: string

  const seasons = [
    { name: "Printemps", month: 1, color: "lime" },
    { name: "Hiver", month: 3 }
  ]

  /** A calendar with the months and seasons above */
  async function createSeasonsCalendar(name: string) {
    const { data: calendar, error } = await admin
      .from("calendars")
      .insert({
        name,
        world_id: worldId,
        today: { day: 10, month: 1, year: 5 },
        state: "published",
        seasons
      })
      .select("id, short_id")
      .single()
    if (error) throw error
    const months = await admin.from("calendar_months").insert(
      ["Primo", "Secundo", "Tertio", "Quarto"].map((month, position) => ({
        name: month,
        days: 30,
        position,
        calendar_id: calendar.id
      }))
    )
    if (months.error) throw months.error
    return calendar as { id: number; short_id: string }
  }

  beforeAll(async () => {
    gm = await createUser("Seasons GM")
    worldId = (await createWorld(gm)).id
    shortId = (await createSeasonsCalendar("Calendrier des saisons")).short_id
  })
  afterAll(() => deleteUser(gm))

  async function openCalendar(width = 1440) {
    const page = await createPage(undefined, { viewport: { width, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page.context().addCookies([{ name: "tttools_lang", value: "en", url: url("/") }])
    await page.goto(url(`/calendars/${shortId}`), { waitUntil: "hydration" })
    // Sub-navigation: the viewed month or year, the season, then « ‹ › » buttons
    const viewed = page.locator("header div.w-40 span").first()
    const previous = page
      .locator("header div.w-40")
      .locator("xpath=following-sibling::div//button")
      .nth(1)
    return { page, viewed, previous }
  }

  it("shows the viewed month's season next to the date, in the month view only", async () => {
    const { page, viewed, previous } = await openCalendar()
    const season = page.getByTestId("current-season")

    await expect.poll(() => viewed.textContent()).toBe("Secundo 5")
    await expect.poll(() => season.textContent()).toContain("Printemps")
    expect(await season.getAttribute("title")).toBe("Season: Printemps")
    expect(await page.getByTestId("current-season-inline").isVisible()).toBe(false)

    // Primo is in the winter from the year before
    await previous.click()
    await expect.poll(() => viewed.textContent()).toBe("Primo 5")
    await expect.poll(() => season.textContent()).toContain("Hiver")

    await page.getByRole("button", { name: "Calendar options" }).first().click()
    await page.getByRole("menuitem", { name: "Display" }).first().hover()
    await page.getByRole("menuitem", { name: "Yearly" }).first().click()
    await expect.poll(() => viewed.textContent()).toBe("Year 5")
    expect(await season.count()).toBe(0)
    await page.close()
  })

  it("puts the season under the date on phones, without widening the page", async () => {
    const { page, viewed } = await openCalendar(375)

    await expect.poll(() => viewed.textContent()).toBe("Secundo 5")
    const inline = page.getByTestId("current-season-inline")
    await expect.poll(() => inline.textContent()).toBe("Season: Printemps")
    expect(await inline.isVisible()).toBe(true)
    expect(await page.getByTestId("current-season").isVisible()).toBe(false)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
      )
    ).toBe(true)
    await page.close()
  })

  describe("in the calendar forms", () => {
    async function openWorldPage() {
      const page = await createPage(undefined, { viewport: { width: 1440, height: 900 } })
      page.setDefaultTimeout(10_000)
      await page
        .context()
        .addCookies([
          { name: "tttools_lang", value: "en", url: url("/") },
          ...gm.cookies.map((c) => ({ ...c, url: url("/") }))
        ])
      await page.goto(url(`/my/worlds/${worldId}`), { waitUntil: "hydration" })
      return page
    }

    it("creates a calendar with seasons picked from its months", async () => {
      const name = `Calendrier ${uid()}`
      const page = await openWorldPage()
      await page
        .locator("li", { has: page.getByText(/Add (a|your first) calendar/) })
        .locator("button")
        .first()
        .click()
      const dialog = page.getByRole("alertdialog")
      await dialog.locator("#new-calendar-name").fill(name)

      // The seasons tab comes right after the months
      const tabs = (await dialog.getByRole("tab").allTextContents()).map((tab) => tab.trim())
      expect(tabs.indexOf("Seasons")).toBe(tabs.indexOf("Months") + 1)

      await dialog.getByRole("tab", { name: "Months" }).click()
      for (const month of ["Primo", "Secundo", "Tertio"]) {
        await dialog.locator("#new-month-name").fill(month)
        await dialog.locator("#new-month-days").fill("30")
        await dialog
          .locator("#new-month-days")
          .locator("xpath=../following-sibling::div//button")
          .first()
          .click()
      }

      await dialog.getByRole("tab", { name: "Seasons" }).click()
      // A new season opens on its options
      await dialog.getByTestId("new-season-name").fill("Hiver")
      await dialog.getByTestId("add-season").click()
      await dialog.getByRole("combobox", { name: "First month of the season" }).click()
      await page.getByRole("option", { name: "Tertio" }).click()
      await dialog.getByTestId("new-season-name").fill("Été")
      await dialog.getByTestId("new-season-name").press("Enter")
      await expect
        .poll(() => dialog.getByTestId("seasons-preview").locator("li").allTextContents())
        .toEqual(["Été: Primo, Secundo", "Hiver: Tertio"])

      await dialog.getByRole("button", { name: "Save" }).click()
      await expect.poll(() => dialog.isVisible()).toBe(false)

      const { data: calendar } = await admin
        .from("calendars")
        .select("seasons")
        .eq("name", name)
        .single()
      // New seasons get the next unused colour
      expect(calendar!.seasons).toEqual([
        { name: "Été", month: 0, color: "amber" },
        { name: "Hiver", month: 2, color: "emerald" }
      ])
      await page.close()
    })

    it("starts a season with its next month when its first month is removed", async () => {
      const name = `Calendrier ${uid()}`
      const { id } = await createSeasonsCalendar(name)
      const page = await openWorldPage()
      const card = page.locator("li", { hasText: name })
      await card.hover()
      await card.locator(".absolute button").first().click()
      const dialog = page.getByRole("alertdialog")

      // Quarto, winter's first month, removed: winter starts with Primo
      await dialog.getByRole("tab", { name: "Months" }).click()
      await dialog.getByRole("button", { name: "Remove Quarto from this calendar" }).click()
      await dialog.getByRole("tab", { name: "Seasons" }).click()
      await expect
        .poll(() => dialog.getByTestId("seasons-preview").locator("li").allTextContents())
        .toEqual(["Hiver: Primo", "Printemps: Secundo, Tertio"])

      await dialog.getByRole("button", { name: "Save" }).click()
      await expect.poll(() => dialog.isVisible()).toBe(false)

      const { data: calendar } = await admin
        .from("calendars")
        .select("seasons")
        .eq("id", id)
        .single()
      expect(calendar!.seasons).toEqual([
        { name: "Hiver", month: 0 },
        { name: "Printemps", month: 1, color: "lime" }
      ])
      await page.close()
    })

    it("gives a season a colour, removes another's, and shows it in the month view", async () => {
      const name = `Calendrier ${uid()}`
      const { id, short_id } = await createSeasonsCalendar(name)
      const page = await openWorldPage()
      const card = page.locator("li", { hasText: name })
      await card.hover()
      await card.locator(".absolute button").first().click()
      const dialog = page.getByRole("alertdialog")
      await dialog.getByRole("tab", { name: "Seasons" }).click()

      // Spring (lime) first, winter (no colour) second
      await dialog.getByRole("button", { name: "Show or hide the options of Printemps" }).click()
      await dialog.getByRole("button", { name: "Show or hide the options of Hiver" }).click()
      const colours = dialog.getByRole("combobox", { name: "Color" })
      await expect.poll(() => colours.allTextContents()).toEqual(["Lime", "No color"])

      await colours.nth(0).click()
      await page.getByRole("option", { name: "No color" }).click()
      await colours.nth(1).click()
      await page.getByRole("option", { name: "Sky" }).click()
      await expect.poll(() => colours.allTextContents()).toEqual(["No color", "Sky"])

      await dialog.getByRole("button", { name: "Save" }).click()
      await expect.poll(() => dialog.isVisible()).toBe(false)

      const { data: calendar } = await admin
        .from("calendars")
        .select("seasons")
        .eq("id", id)
        .single()
      expect(calendar!.seasons).toEqual([
        { name: "Printemps", month: 1 },
        { name: "Hiver", month: 3, color: "sky" }
      ])

      // Spring has no colour any more; two months on, Quarto 5 is in winter: a sky leaf
      await page.goto(url(`/calendars/${short_id}`), { waitUntil: "hydration" })
      const leaf = page.getByTestId("current-season-leaf")
      await expect.poll(() => leaf.getAttribute("class")).toContain("opacity-60")
      const next = page
        .locator("header div.w-40")
        .locator("xpath=following-sibling::div//button")
        .nth(2)
      await next.click()
      await next.click()
      await expect.poll(() => page.getByTestId("current-season").textContent()).toContain("Hiver")
      expect(await leaf.getAttribute("class")).toContain("element-sky")
      await page.close()
    })
  })
})
