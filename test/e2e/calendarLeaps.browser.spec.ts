import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  admin,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  uid,
  type TestUser
} from "./helpers/supabase"

type Page = Awaited<ReturnType<typeof createPage>>

/**
 * Leap days and extra days, in a browser: a calendar of Primo, the Feast (a day outside the
 * week every 4 years), Secundo (29 days every 4 years) and Tertio. Today is 10 Secundo 5.
 */
describe("leap days and extra days", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let worldId: number
  let shortId: string

  const leapRules = [
    { month: 1, days: 1, every: 4, offset: 0 },
    { month: 2, days: 1, every: 4, offset: 0 }
  ]

  /** A calendar with the months above, its leap rules and two yearly events */
  async function createLeapCalendar(name: string) {
    const { data: calendar, error } = await admin
      .from("calendars")
      .insert({
        name,
        world_id: worldId,
        today: { day: 10, month: 2, year: 5 },
        state: "published",
        weekdays: ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"],
        week_start: 0,
        leap_rules: leapRules
      })
      .select("id, short_id")
      .single()
    if (error) throw error
    // Every row with the same columns: a bulk insert fills missing ones with null
    const months = await admin.from("calendar_months").insert(
      [
        { name: "Primo", days: 30, kind: "month", in_week: true },
        { name: "Feast", days: 0, kind: "extra", in_week: false },
        { name: "Secundo", days: 28, kind: "month", in_week: true },
        { name: "Tertio", days: 31, kind: "month", in_week: true }
      ].map((month, position) => ({ ...month, position, calendar_id: calendar.id }))
    )
    if (months.error) throw months.error
    const yearly = { repeat: { unit: "year", every: 1 } }
    await createEvent(calendar.id, "Leap feast", { day: 29, month: 2, year: 4 }, yearly)
    await createEvent(calendar.id, "Feast day", { day: 1, month: 1, year: 4 }, yearly)
    return calendar as { id: number; short_id: string }
  }

  beforeAll(async () => {
    gm = await createUser("Leap GM")
    worldId = (await createWorld(gm)).id
    shortId = (await createLeapCalendar("Calendrier bissextile")).short_id
  })
  afterAll(() => deleteUser(gm))

  async function openCalendar() {
    const page = await createPage(undefined, { viewport: { width: 1440, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page.context().addCookies([{ name: "tttools_lang", value: "en", url: url("/") }])
    await page.goto(url(`/calendars/${shortId}`), { waitUntil: "hydration" })
    // Sub-navigation: the viewed month or year, then « ‹ › » buttons
    const viewed = page.locator("header div.w-40 span").first()
    const previous = page
      .locator("header div.w-40")
      .locator("xpath=following-sibling::div//button")
      .nth(1)
    return { page, viewed, previous }
  }

  /** Day numbers of the month grid */
  const monthDays = (page: Page) =>
    // The day number, not the screen reader's note on leap days
    page.locator('[data-testid="month-row"] button > span:not(.sr-only)').allTextContents()

  it("shows leap days and extra days in the month view in leap years only", async () => {
    const { page, viewed, previous } = await openCalendar()

    // Year 5: no leap day, and no leap feast
    await expect.poll(() => viewed.textContent()).toBe("Secundo 5")
    expect((await monthDays(page)).at(-1)).toBe("28")
    expect(await page.locator("button.event-button", { hasText: "Leap feast" }).count()).toBe(0)

    // Back to year 4, passing over the Feast, which year 5 does not have
    await previous.click()
    await expect.poll(() => viewed.textContent()).toBe("Primo 5")
    await previous.click()
    await expect.poll(() => viewed.textContent()).toBe("Tertio 4")
    await previous.click()
    await expect.poll(() => viewed.textContent()).toBe("Secundo 4")
    await expect.poll(async () => (await monthDays(page)).at(-1)).toBe("29")
    expect(await page.locator(".leap-day").getAttribute("title")).toBe(
      "Leap day: only in some years"
    )
    await expect
      .poll(() => page.locator("button.event-button", { hasText: "Leap feast" }).count())
      .toBe(1)

    await previous.click()
    await expect.poll(() => viewed.textContent()).toBe("Feast 4")
    expect(await page.getByTestId("outside-week-header").textContent()).toContain(
      "Days outside the week"
    )
    expect(await page.getByTestId("weekday-header").count()).toBe(0)
    await expect
      .poll(() => page.locator("button.event-button", { hasText: "Feast day" }).count())
      .toBe(1)

    await previous.click()
    await expect.poll(() => viewed.textContent()).toBe("Primo 4")
    await page.close()
  })

  it("shows extra days and leap years in the year view", async () => {
    const { page, viewed, previous } = await openCalendar()
    await page.getByRole("button", { name: "Calendar options" }).first().click()
    await page.getByRole("menuitem", { name: "Display" }).first().hover()
    await page.getByRole("menuitem", { name: "Yearly" }).first().click()
    const blocks = () => page.locator('[data-testid="year-month"] h2').allTextContents()

    await expect.poll(() => viewed.textContent()).toBe("Year 5")
    expect((await blocks()).map((name) => name.trim())).toEqual(["Primo", "Secundo", "Tertio"])
    expect(await page.getByTestId("leap-year").count()).toBe(0)

    await previous.click()
    await expect.poll(() => viewed.textContent()).toBe("Year 4")
    await expect
      .poll(async () => (await blocks()).map((name) => name.trim()))
      .toEqual(["Primo", "Feast", "Secundo", "Tertio"])
    expect(await page.getByTestId("leap-year").textContent()).toContain("Leap year · 91 days")
    expect(await page.locator("button.leap-day").count()).toBe(2)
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

    it("creates a calendar with extra days outside the week and a leap rule", async () => {
      const name = `Calendrier ${uid()}`
      const page = await openWorldPage()
      await page
        .locator("li", { has: page.getByText(/Add (a|your first) calendar/) })
        .locator("button")
        .first()
        .click()
      const dialog = page.getByRole("alertdialog")
      await dialog.locator("#new-calendar-name").fill(name)

      await dialog.getByRole("tab", { name: "Weeks" }).click()
      for (const weekday of ["Lun", "Mar", "Mer"]) {
        await dialog.locator("#new-weekday-name").fill(weekday)
        await dialog.locator("#new-weekday-name").press("Enter")
      }

      await dialog.getByRole("tab", { name: "Months" }).click()
      for (const [month, days, kind] of [
        ["Primo", "30", "Month"],
        ["Fête", "0", "Extra days"],
        ["Secundo", "28", "Month"]
      ] as const) {
        await dialog.locator("#new-month-kind").click()
        await page.getByRole("option", { name: kind, exact: true }).click()
        await dialog.locator("#new-month-name").fill(month)
        await dialog.locator("#new-month-days").fill(days)
        await dialog
          .locator("#new-month-days")
          .locator("xpath=../following-sibling::div//button")
          .first()
          .click()
      }
      await dialog.getByTestId("month-outside-week").click()

      await dialog.getByRole("tab", { name: "Leap days" }).click()
      await dialog.getByTestId("add-leap-rule").click()
      await dialog.getByRole("combobox", { name: "Month changed by this rule" }).click()
      await page.getByRole("option", { name: "Fête" }).click()
      await dialog.getByTestId("leap-rule-year").fill("2")
      await expect
        .poll(() => dialog.getByTestId("leap-preview").textContent())
        .toContain("2: 59 days")

      await dialog.getByRole("button", { name: "Save" }).click()
      await expect.poll(() => dialog.isVisible()).toBe(false)

      const { data: calendar } = await admin
        .from("calendars")
        .select("leap_rules, months:calendar_months (name, days, kind, in_week, position)")
        .eq("name", name)
        .single()
      expect(calendar!.leap_rules).toEqual([{ month: 1, days: 1, every: 4, offset: 2 }])
      expect(calendar!.months.toSorted((a, b) => a.position - b.position)).toEqual([
        { name: "Primo", days: 30, kind: "month", in_week: true, position: 0 },
        { name: "Fête", days: 0, kind: "extra", in_week: false, position: 1 },
        { name: "Secundo", days: 28, kind: "month", in_week: true, position: 2 }
      ])
      await page.close()
    })

    it("warns about events left on days that no longer exist, and keeps them", async () => {
      const name = `Calendrier ${uid()}`
      const { id } = await createLeapCalendar(name)
      const page = await openWorldPage()
      const card = page.locator("li", { hasText: name })
      await card.hover()
      await card.locator(".absolute button").first().click()
      const dialog = page.getByRole("alertdialog")

      // Secundo's rule is the second one
      await dialog.getByRole("tab", { name: "Leap days" }).click()
      await dialog.getByRole("button", { name: "Remove this leap rule" }).nth(1).click()
      const warning = dialog.getByTestId("stranded-events")
      await expect.poll(() => warning.textContent()).toContain("Leap feast")
      expect(await warning.textContent()).not.toContain("Feast day")

      await dialog.getByRole("button", { name: "Save" }).click()
      await expect.poll(() => dialog.isVisible()).toBe(false)

      const { data: calendar } = await admin
        .from("calendars")
        .select("leap_rules, events:calendar_events (title)")
        .eq("id", id)
        .single()
      expect(calendar!.leap_rules).toEqual([leapRules[0]])
      expect(calendar!.events.map((e) => e.title).sort()).toEqual(["Feast day", "Leap feast"])
      await page.close()
    })

    it("does not let a month with events be removed", async () => {
      const name = `Calendrier ${uid()}`
      await createLeapCalendar(name)
      const page = await openWorldPage()
      const card = page.locator("li", { hasText: name })
      await card.hover()
      await card.locator(".absolute button").first().click()
      const dialog = page.getByRole("alertdialog")

      await dialog.getByRole("tab", { name: "Months" }).click()
      await dialog.getByRole("button", { name: "Remove Feast from this calendar" }).click()

      await expect
        .poll(() => dialog.getByTestId("month-has-events").textContent())
        .toContain("Feast still has events")
      expect(await dialog.getByRole("button", { name: "Save" }).isDisabled()).toBe(true)
      await page.close()
    })
  })
})
