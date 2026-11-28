import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  createCalendar,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "./helpers/supabase"

type Page = Awaited<ReturnType<typeof createPage>>

describe("events spanning several months, in the month view", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let page: Page

  beforeAll(async () => {
    gm = await createUser("Span GM")
    // "today" is 10 Secundo 5; months are Primo (30), Secundo (28), Tertio (31)
    const calendar = await createCalendar((await createWorld(gm)).id)
    await createEvent(
      calendar.id,
      "Long winter",
      { day: 25, month: 0, year: 5 },
      {
        end_date: { day: 2, month: 2, year: 5 }
      }
    )
    page = await createPage(undefined, { viewport: { width: 1440, height: 900 } })
    await page.context().addCookies([{ name: "tttools_lang", value: "en", url: url("/") }])
    await page.goto(url(`/calendars/${calendar.short_id}`), { waitUntil: "hydration" })
  })
  afterAll(async () => {
    await deleteUser(gm)
    await page?.close()
  })

  const bars = () => page.locator("button.event-button", { hasText: "Long winter" })
  // Each bar sits in a wrapper placed with `grid-column: <first column> / span <days>`
  const spans = () =>
    bars().evaluateAll((buttons) =>
      buttons.map((b) => (b.parentElement as HTMLElement).style.gridColumn.replace(/\s+/g, " "))
    )

  it("draws one bar per row of a month it covers, cut at the end of each row", async () => {
    // Secundo has 28 days, 10 per row: 1-10, 11-20, 21-28
    await expect.poll(() => spans()).toEqual(["1 / span 10", "1 / span 10", "1 / span 8"])
  })

  it("opens the details of a full-row bar above or below it, inside the screen", async () => {
    await bars().first().click()
    const popover = page.locator(".event-popover")

    await expect.poll(() => popover.getAttribute("data-side")).toMatch(/^(top|bottom)$/)
    const box = (await popover.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(1440)

    await page.keyboard.press("Escape")
    await expect.poll(() => popover.count()).toBe(0)
  })

  it("starts the bar on its start day", async () => {
    const previous = page
      .locator("header div.w-40")
      .locator("xpath=following-sibling::div//button")
      .nth(1)
    await previous.click()

    // Primo: 25 → 30, in the row 21-30
    await expect.poll(() => spans()).toEqual(["5 / span 6"])
  })

  it("ends the bar on its end day", async () => {
    const next = page
      .locator("header div.w-40")
      .locator("xpath=following-sibling::div//button")
      .nth(2)
    await next.click()
    await next.click()

    // Tertio: 1 → 2
    await expect.poll(() => spans()).toEqual(["1 / span 2"])
  })
})
