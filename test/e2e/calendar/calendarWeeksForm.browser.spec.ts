import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import { openBlankCalendarForm, openCalendarUpdateForm } from "../helpers/calendarForm"
import {
  admin,
  createCalendar,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

type Page = Awaited<ReturnType<typeof createPage>>

/** Weeks set in the calendar forms: the GM names the weekdays and picks today's */
describe("calendar weeks in the calendar forms", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let worldId: number

  beforeAll(async () => {
    gm = await createUser("Weeks Form GM")
    worldId = (await createWorld(gm, "draft")).id
  })
  afterAll(() => deleteUser(gm))

  async function openWorldPage(
    viewport = { width: 1440, height: 900 },
    { liveUpdates = true } = {}
  ) {
    const page = await createPage(undefined, { viewport })
    page.setDefaultTimeout(10_000)
    if (!liveUpdates) await page.routeWebSocket(/\/realtime\//, () => {})
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(`/my/worlds/${worldId}`), { waitUntil: "hydration" })
    return page
  }

  async function addWeekdays(page: Page, names: string[]) {
    const dialog = page.getByRole("alertdialog")
    await dialog.getByRole("tab", { name: "Weeks" }).click()
    for (const name of names) {
      await dialog.locator("#new-weekday-name").fill(name)
      await dialog.locator("#new-weekday-name").press("Enter")
    }
  }

  async function pickTodayWeekday(page: Page, name: string) {
    await page.getByRole("alertdialog").getByRole("combobox", { name: "Today's weekday" }).click()
    await page.getByRole("option", { name, exact: true }).click()
  }

  const storedWeeks = async (name: string) =>
    (
      await admin
        .from("calendars")
        .select("short_id, weekdays, week_start")
        .eq("world_id", worldId)
        .eq("name", name)
        .single()
    ).data!

  it("creates a calendar whose today falls on the weekday picked", async () => {
    const page = await openWorldPage()
    await openBlankCalendarForm(page)
    const dialog = page.getByRole("alertdialog")
    await dialog.locator("#new-calendar-name").fill("Calendrier hebdomadaire")

    await dialog.getByRole("tab", { name: "Months" }).click()
    for (const [name, days] of [
      ["Primo", "30"],
      ["Secundo", "28"]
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
    await dialog.locator("#new-month-current-day").first().fill("10")
    await dialog.locator('button[aria-haspopup="menu"]').click()
    await page.getByRole("menuitem", { name: "Secundo" }).click()
    await dialog.locator("#new-month-current-day").last().fill("5")

    await addWeekdays(page, ["Lun", "Mar", "Mer", "Jeu", "Ven"])
    await pickTodayWeekday(page, "Jeu")
    // Added after today's weekday was picked: today stays a Jeu
    await addWeekdays(page, ["Sam", "Dim"])

    await dialog.getByRole("button", { name: "Save" }).click()
    await expect.poll(() => dialog.isVisible()).toBe(false)

    // 10 Secundo 5 is day 5 × 58 + 30 + 9 = 329: (week_start + 329) % 7 = 3 (Jeu)
    const calendar = await storedWeeks("Calendrier hebdomadaire")
    expect(calendar.weekdays).toEqual(["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"])
    expect((calendar.week_start + 329) % 7).toBe(3)

    // The calendar's heading says so
    await page.goto(url(`/calendars/${calendar.short_id}`), { waitUntil: "hydration" })
    await expect.poll(() => page.locator("h1").textContent()).toContain("Jeu 10 Secundo 5")
    await page.close()
  })

  it("edits the weeks of an existing calendar, and removes them", async () => {
    await createCalendar(worldId, "draft", {
      name: "Calendrier à modifier",
      weekdays: ["Un", "Deux", "Trois"],
      week_start: 1
    })
    const page = await openWorldPage()
    const dialog = await openCalendarUpdateForm(page, "Calendrier à modifier")

    await dialog.getByRole("tab", { name: "Weeks" }).click()
    // Today (10 Secundo 5, day 484) falls on (1 + 484) % 3 = 2: "Trois"
    await expect
      .poll(() => dialog.getByRole("combobox", { name: "Today's weekday" }).textContent())
      .toContain("Trois")
    await addWeekdays(page, ["Quatre"])
    await dialog.getByRole("button", { name: "Save" }).click()
    await expect.poll(() => dialog.isVisible()).toBe(false)

    let stored = await storedWeeks("Calendrier à modifier")
    expect(stored.weekdays).toEqual(["Un", "Deux", "Trois", "Quatre"])
    // Today is still a "Trois"
    expect((stored.week_start + 484) % 4).toBe(2)

    // Emptying the list removes the weeks
    await openCalendarUpdateForm(page, "Calendrier à modifier")
    await dialog.getByRole("tab", { name: "Weeks" }).click()
    for (const name of ["Un", "Deux", "Trois", "Quatre"]) {
      await dialog.getByRole("button", { name: `Remove ${name} from the week` }).click()
    }
    await dialog.getByRole("button", { name: "Save" }).click()
    await expect.poll(() => dialog.isVisible()).toBe(false)

    stored = await storedWeeks("Calendrier à modifier")
    expect(stored).toMatchObject({ weekdays: [], week_start: 0 })
    await page.close()
  })

  it("reopens with what was just saved, without waiting for a live update", async () => {
    await createCalendar(worldId, "draft", {
      name: "Calendrier rouvert",
      weekdays: ["Un", "Deux"]
    })
    const page = await openWorldPage(undefined, { liveUpdates: false })
    const dialog = await openCalendarUpdateForm(page, "Calendrier rouvert")
    await addWeekdays(page, ["Trois"])
    await dialog.getByRole("button", { name: "Save" }).click()
    await expect.poll(() => dialog.isVisible()).toBe(false)

    await openCalendarUpdateForm(page, "Calendrier rouvert")
    await dialog.getByRole("tab", { name: "Weeks" }).click()
    await expect
      .poll(() => dialog.getByRole("button", { name: "Remove Trois from the week" }).count())
      .toBe(1)
    await page.close()
  })

  it("does not save a 1-day week", async () => {
    const page = await openWorldPage()
    await openBlankCalendarForm(page)
    const dialog = page.getByRole("alertdialog")
    await dialog.locator("#new-calendar-name").fill("Semaine trop courte")
    await dialog.getByRole("tab", { name: "Months" }).click()
    await dialog.locator("#new-month-name").fill("Primo")
    await dialog.locator("#new-month-days").fill("30")
    await dialog
      .locator("#new-month-days")
      .locator("xpath=../following-sibling::div//button")
      .first()
      .click()

    await addWeekdays(page, ["Seul"])

    expect(await dialog.getByText("A week needs at least 2 days.").count()).toBe(1)
    expect(await dialog.getByRole("button", { name: "Save" }).isDisabled()).toBe(true)
    await page.close()
  })
})
