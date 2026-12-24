import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  createCalendar,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"
import { subnav } from "../helpers/subnav"

/**
 * The sub-navigation's |‹ ›| buttons: they jump to the nearest event outside the view, passing
 * over those in it, and say when there is none. The calendar has Primo (30 days), Secundo (28)
 * and Tertio (31); today is 10 Secundo 5. Founding is on 1 Primo 5, Far future on 3 Tertio 7,
 * and a private event on 1 Primo 3, which guests never get.
 */
describe("previous and next event", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let calendar: { id: number; short_id: string }

  beforeAll(async () => {
    gm = await createUser("Event nav GM")
    calendar = await createCalendar((await createWorld(gm)).id)
    await createEvent(calendar.id, "Founding", { day: 1, month: 0, year: 5 })
    await createEvent(calendar.id, "Far future", { day: 3, month: 2, year: 7 })
    await createEvent(calendar.id, "Secret", { day: 1, month: 0, year: 3 }, { hidden: true })
  })
  afterAll(() => deleteUser(gm))

  /** Opens the calendar's public page as a guest */
  async function load(viewport = { width: 1440, height: 900 }) {
    const page = await createPage(undefined, { viewport })
    await page.context().addCookies([{ name: "tttools_lang", value: "en", url: url("/") }])
    await page.goto(url(`/calendars/${calendar.short_id}`), { waitUntil: "hydration" })
    await page.waitForLoadState("networkidle")
    return page
  }

  const heading = (page: Awaited<ReturnType<typeof load>>) => page.locator("h1").first()

  it("jumps to the next and previous events, and says when there is none", async () => {
    const page = await load()
    const { viewed, nextEvent, prevEvent } = subnav(page)
    await expect.poll(() => viewed.textContent()).toContain("Secundo 5")

    await nextEvent.click()
    await expect.poll(() => viewed.textContent()).toContain("Tertio 7")
    await expect.poll(() => heading(page).textContent()).toContain("3 Tertio 7")
    expect(new URL(page.url()).search).toBe("?day=3&month=2&year=7")

    // Far future is in view: passed over, back to Founding
    await prevEvent.click()
    await expect.poll(() => viewed.textContent()).toContain("Primo 5")
    await expect.poll(() => heading(page).textContent()).toContain("1 Primo 5")

    // The private event is not the guest's to see
    await prevEvent.click()
    await expect.poll(() => page.getByText("No earlier event").isVisible()).toBe(true)
    expect(await viewed.textContent()).toContain("Primo 5")
    await page.close()
  })

  it("fits the six buttons on phones, without widening the page", async () => {
    const page = await load({ width: 375, height: 800 })
    const buttons = subnav(page)
    await expect.poll(() => buttons.viewed.textContent()).toContain("Secundo 5")

    for (const button of [
      buttons.prevEvent,
      buttons.pastFar,
      buttons.previous,
      buttons.next,
      buttons.futureFar,
      buttons.nextEvent
    ]) {
      expect(await button.isVisible()).toBe(true)
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
      )
    ).toBe(true)

    await buttons.nextEvent.click()
    await expect.poll(() => buttons.viewed.textContent()).toContain("Tertio 7")
    await page.close()
  })
})
