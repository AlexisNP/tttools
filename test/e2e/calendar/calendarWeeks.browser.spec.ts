import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { $fetch, createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  createCalendar,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  today,
  type TestUser
} from "../helpers/supabase"

/**
 * With weeks, the month grid has one column per weekday on every screen, so a day sits in the
 * same column on desktop and on a phone, and the server render already has the final layout.
 */

const viewports = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 }
}

describe("month view of calendars with and without weeks", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let week: { id: number; short_id: string }
  let longWeek: { short_id: string }
  let noWeeks: { short_id: string }

  beforeAll(async () => {
    gm = await createUser("Weeks GM")
    const worldId = (await createWorld(gm)).id
    // 1 Secundo 5 is day 475 since year 0, today (10 Secundo 5) day 484. Starting year 0 on Jeu (3),
    // 1 Secundo 5 falls on (3 + 475) % 7 = 2 (Mer) and today on (3 + 484) % 7 = 4 (Ven)
    week = await createCalendar(worldId, "published", {
      weekdays: ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"],
      week_start: 3
    })
    await createEvent(week.id, "Market day", today)
    // The longest week there is, on a phone
    longWeek = await createCalendar(worldId, "published", {
      weekdays: Array.from({ length: 14 }, (_, i) => `Weekday ${i + 1}`),
      week_start: 0
    })
    noWeeks = await createCalendar(worldId)
  })
  afterAll(() => deleteUser(gm))

  async function load(shortId: string, viewport: { width: number; height: number }) {
    const page = await createPage(undefined, { viewport })
    await page.context().addCookies([{ name: "tttools_lang", value: "en", url: url("/") }])
    const hydrationMessages: string[] = []
    page.on("console", (message) => {
      if (/hydrat/i.test(message.text())) hydrationMessages.push(message.text())
    })
    await page.goto(url(`/calendars/${shortId}`), { waitUntil: "hydration" })
    await page.waitForLoadState("networkidle")
    return { page, hydrationMessages }
  }

  it("server-renders the weekday names and the blank cells before day 1", async () => {
    const html = await $fetch<string>(`/calendars/${week.short_id}`, {
      headers: { cookie: "tttools_lang=en" }
    })

    expect(html).toContain('data-testid="weekday-header"')
    expect(html).toContain('title="Dim"')
    expect(html.match(/class="blank-tile/g)).toHaveLength(2)
    // Today's full date starts with its weekday
    expect(html).toMatch(/<h1[^>]*>[\s\S]*?Ven 10 Secundo 5/)
  })

  for (const [name, viewport] of Object.entries(viewports)) {
    it(`keeps each day in its weekday's column on ${name}, without hydration mismatches`, async () => {
      const { page, hydrationMessages } = await load(week.short_id, viewport)

      expect(hydrationMessages).toEqual([])
      const grids = page.locator('[data-testid="month-row"]')
      await expect
        .poll(() =>
          grids.first().evaluate((grid) => (grid as HTMLElement).style.gridTemplateColumns)
        )
        .toBe("repeat(7, minmax(0px, 1fr))")
      expect(await grids.first().locator(".blank-tile").count()).toBe(2)
      // 10 Secundo: 2nd row, 5th column (Ven)
      const chip = page.locator("button.event-button", { hasText: "Market day" })
      await expect
        .poll(() =>
          chip.evaluate((b) =>
            (b.parentElement as HTMLElement).style.gridColumn.replace(/\s+/g, " ")
          )
        )
        .toBe("5 / span 1")
      await page.close()
    })
  }

  it("fits a 14-day week on a phone without scrolling sideways", async () => {
    const { page, hydrationMessages } = await load(longWeek.short_id, viewports.mobile)

    expect(hydrationMessages).toEqual([])
    await expect
      .poll(() =>
        page
          .locator('[data-testid="month-row"]')
          .first()
          .evaluate((grid) => (grid as HTMLElement).style.gridTemplateColumns)
      )
      .toBe("repeat(14, minmax(0px, 1fr))")
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true)
    // Shortened names on a phone, the full one in the title
    const header = page.getByTestId("weekday-header")
    expect(await header.locator('abbr[title="Weekday 14"]').count()).toBe(1)
    expect(await header.getByText("Wee", { exact: true }).first().isVisible()).toBe(true)
    expect(await header.getByText("Weekday 14", { exact: true }).isVisible()).toBe(false)
    await page.close()
  })

  // Weeks are optional: a calendar without them keeps the screen-width layout
  for (const [width, columns] of [
    [1440, 10],
    [800, 7],
    [390, 5]
  ] as const) {
    it(`keeps ${columns} days per row at ${width}px for a calendar without weeks`, async () => {
      const { page, hydrationMessages } = await load(noWeeks.short_id, { width, height: 900 })

      expect(hydrationMessages).toEqual([])
      await expect
        .poll(() =>
          page
            .getByTestId("month-row")
            .first()
            .evaluate((grid) => (grid as HTMLElement).style.gridTemplateColumns)
        )
        .toBe(`repeat(${columns}, minmax(0px, 1fr))`)
      expect(await page.getByTestId("weekday-header").count()).toBe(0)
      expect(await page.locator(".blank-tile").count()).toBe(0)
      // Full dates have no weekday
      expect((await page.locator("h1").textContent())!.trim()).toBe("10 Secundo 5")
      await page.close()
    })
  }
})
