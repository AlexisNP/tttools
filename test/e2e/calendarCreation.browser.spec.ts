import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import { admin, createUser, createWorld, deleteUser, type TestUser } from "./helpers/supabase"
import { subnav } from "./helpers/subnav"

describe("creating a calendar in a browser", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let worldId: number

  beforeAll(async () => {
    gm = await createUser("Calendar Maker")
    worldId = (await createWorld(gm, "draft")).id
  })
  afterAll(async () => {
    await deleteUser(gm)
  })

  // Regression: "today" used to be saved with a 1-based month, so the calendar opened one month
  // late, and on a month that does not exist when the last month was picked
  it("opens the new calendar on the month picked as today, even the last one", async () => {
    const page = await createPage(undefined, { viewport: { width: 1440, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(`/my/worlds/${worldId}`), { waitUntil: "hydration" })

    // the card is covered by a transparent button that takes the click
    await page
      .locator("li", { has: page.getByText(/Add (a|your first) calendar/) })
      .locator("button")
      .first()
      .click()
    const dialog = page.getByRole("alertdialog")
    await dialog.locator("#new-calendar-name").fill("Calendrier des marées")

    await dialog.getByRole("tab", { name: "Months" }).click()
    for (const [name, days] of [
      ["Primo", "30"],
      ["Secundo", "28"],
      ["Tertio", "31"]
    ]) {
      await dialog.locator("#new-month-name").fill(name!)
      await dialog.locator("#new-month-days").fill(days!)
      await dialog
        .locator("#new-month-days")
        .locator("xpath=../following-sibling::div//button")
        .first()
        .click()
    }

    await dialog.getByRole("tab", { name: "Today" }).click()
    await dialog.locator("#new-month-current-day").first().fill("12")
    await dialog.locator('button[aria-haspopup="menu"]').click()
    await page.getByRole("menuitem", { name: "Tertio" }).click()
    await expect
      .poll(() => dialog.locator('button[aria-haspopup="menu"]').textContent())
      .toContain("Tertio")
    await dialog.locator("#new-month-current-day").last().fill("7")

    await dialog.getByRole("button", { name: "Save" }).click()
    await expect.poll(() => dialog.isVisible()).toBe(false)

    const { data: calendar } = await admin
      .from("calendars")
      .select("short_id, today")
      .eq("world_id", worldId)
      .eq("name", "Calendrier des marées")
      .single()
    expect(calendar!.today).toEqual({ day: 12, month: 2, year: 7 })

    await page.goto(url(`/calendars/${calendar!.short_id}`), { waitUntil: "hydration" })
    await expect.poll(() => subnav(page).viewed.textContent()).toBe("Tertio 7")
    await page.close()
  })

  it("starts from an empty form each time it is opened", async () => {
    const page = await createPage(undefined, { viewport: { width: 1440, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(`/my/worlds/${worldId}`), { waitUntil: "hydration" })
    const open = () =>
      page
        .locator("li", { has: page.getByText(/Add (a|your first) calendar/) })
        .locator("button")
        .first()
        .click()
    const dialog = page.getByRole("alertdialog")

    await open()
    await dialog.locator("#new-calendar-name").fill("Abandoned")
    await dialog.getByRole("tab", { name: "Months" }).click()
    await dialog.locator("#new-month-name").fill("Leftover")
    await dialog.locator("#new-month-days").fill("30")
    await dialog
      .locator("#new-month-days")
      .locator("xpath=../following-sibling::div//button")
      .first()
      .click()
    await expect.poll(() => dialog.getByText("Leftover").count()).toBeGreaterThan(0)
    await dialog.getByRole("button", { name: "Cancel" }).click()
    await expect.poll(() => dialog.isVisible()).toBe(false)

    await open()
    expect(await dialog.locator("#new-calendar-name").inputValue()).toBe("")
    await dialog.getByRole("tab", { name: "Months" }).click()
    expect(await dialog.getByText("Leftover").count()).toBe(0)
    await page.close()
  })
})
