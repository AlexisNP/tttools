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

  const chips = () => page.locator("button.event-button", { hasText: "Long winter" })
  const corners = () =>
    chips().evaluateAll((buttons) =>
      buttons.map((b) =>
        b.classList.contains("rounded-none")
          ? "middle"
          : b.classList.contains("rounded-r-none")
            ? "start"
            : b.classList.contains("rounded-l-none")
              ? "end"
              : "single"
      )
    )

  // Regression: the event used to be missing from Secundo entirely
  it("shows the event on every day of a month it covers", async () => {
    await expect.poll(() => chips().count()).toBe(28)
    expect(new Set(await corners())).toEqual(new Set(["middle"]))
  })

  // Regression: only its start day used to show it
  it("shows it from its start day to the end of the month it starts in", async () => {
    const previous = page
      .locator("header div.w-40")
      .locator("xpath=following-sibling::div//button")
      .nth(1)
    await previous.click()

    await expect.poll(() => chips().count()).toBe(6) // 25 → 30 Primo
    expect(await corners()).toEqual(["start", "middle", "middle", "middle", "middle", "middle"])
  })

  it("ends it on its end day in the month it ends in", async () => {
    const next = page
      .locator("header div.w-40")
      .locator("xpath=following-sibling::div//button")
      .nth(2)
    await next.click()
    await next.click()

    await expect.poll(() => chips().count()).toBe(2) // 1 → 2 Tertio
    expect(await corners()).toEqual(["middle", "end"])
  })
})
