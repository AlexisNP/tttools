import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  admin,
  createCalendar,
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

  beforeAll(async () => {
    gm = await createUser("Drag GM")
    const calendar = await createCalendar((await createWorld(gm)).id)
    shortId = calendar.short_id
    eventId = (await createEvent(calendar.id, "Market day", { day: 3, month: 1, year: 5 })).id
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
    await page.close()
  })
})
