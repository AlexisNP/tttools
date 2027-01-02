import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  admin,
  createCalendar,
  createCategory,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

describe("moving an event by drag and drop", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let eventId: number
  let shortId: string
  let categoryIds: number[]

  beforeAll(async () => {
    gm = await createUser("Drag GM")
    const calendar = await createCalendar((await createWorld(gm)).id)
    shortId = calendar.short_id
    const [trade, omens] = await Promise.all([
      createCategory(calendar.id, "Trade", "amber"),
      createCategory(calendar.id, "Omens", "violet")
    ])
    categoryIds = [trade.id, omens.id]
    const event = await createEvent(
      calendar.id,
      "Market day",
      { day: 3, month: 1, year: 5 },
      { categoryIds, secretCategoryIds: [omens.id] }
    )
    eventId = event.id
  })
  afterAll(() => deleteUser(gm))

  it("moves a single-day event to the day it is dropped on", async () => {
    const page = await createPage(undefined, { viewport: { width: 1440, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(`/calendars/${shortId}`), { waitUntil: "hydration" })

    const chip = page.locator("button.event-button", { hasText: "Market day" })
    // The day cell under the event layer: the tile whose day number is 16
    const target = page.locator(".tile", {
      has: page.locator("button > span", { hasText: /^16$/ })
    })
    await chip.dragTo(target, { targetPosition: { x: 40, y: 90 } })

    await expect
      .poll(async () => {
        const { data } = await admin
          .from("calendar_events")
          .select("start_date")
          .eq("id", eventId)
          .single()
        return data?.start_date
      })
      .toEqual({ day: 16, month: 1, year: 5 })

    // Redrawn in its new day: column 6 of the row 11-20
    await expect
      .poll(() =>
        chip.evaluate((b) => (b.parentElement as HTMLElement).style.gridColumn.replace(/\s+/g, " "))
      )
      .toBe("6 / span 1")

    const { data: moved } = await admin
      .from("calendar_events")
      .select("category, links:calendar_event_categories_links(calendar_event_category_id, secret)")
      .eq("id", eventId)
      .single()
    expect(moved).toEqual({
      category: categoryIds[0],
      links: [{ calendar_event_category_id: categoryIds[1], secret: true }]
    })
    await page.close()
  })
})
