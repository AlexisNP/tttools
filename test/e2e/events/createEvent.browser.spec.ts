import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  createCalendar,
  createUser,
  createWorld,
  deleteUser,
  uid,
  type TestUser
} from "../helpers/supabase"

type Page = Awaited<ReturnType<typeof createPage>>

describe("creating an event from a day", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let calendarId: number

  beforeAll(async () => {
    gm = await createUser("Create GM")
    calendarId = (await createCalendar((await createWorld(gm)).id)).id
  })
  afterAll(() => deleteUser(gm))

  async function openCalendar(width: number) {
    const page = await createPage(undefined, { viewport: { width, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((cookie) => ({ ...cookie, url: url("/") }))
      ])
    await page.goto(url(`/my/calendars/${calendarId}`), { waitUntil: "hydration" })
    return page
  }

  const overlay = (page: Page, day: number) => page.getByTestId("day-create-overlay").nth(day - 1)
  const titleField = (page: Page) => page.locator("#new-event-title")

  it("opens one popover beside the day clicked, and saves on that day", async () => {
    const page = await openCalendar(1440)
    await overlay(page, 12).click({ position: { x: 30, y: 90 } })
    const popover = page.getByRole("dialog")
    await titleField(page).waitFor()
    expect(await popover.count()).toBe(1)
    const [box, day] = [(await popover.boundingBox())!, (await overlay(page, 12).boundingBox())!]
    expect(box.x >= day.x + day.width || box.x + box.width <= day.x).toBe(true)

    const title = `Fair ${uid()}`
    await titleField(page).fill(title)
    await page.getByRole("button", { name: "Save" }).click()
    await titleField(page).waitFor({ state: "detached" })
    await page.locator("button.event-button", { hasText: title }).waitFor()

    await page.locator("button.event-button", { hasText: title }).click()
    await expect.poll(() => page.locator(".event-popover").textContent()).toContain("12 Secundo")
    await page.close()
  })

  it("scrolls the popover in a low window, down to its save button", async () => {
    const page = await openCalendar(1440)
    await page.setViewportSize({ width: 1440, height: 560 })
    const day = (await overlay(page, 12).boundingBox())!
    await overlay(page, 12).click({ position: { x: 30, y: day.height - 6 } })
    const title = `Low ${uid()}`
    await titleField(page).fill(title)
    await page.getByRole("button", { name: "Save" }).click()
    await page.locator("button.event-button", { hasText: title }).waitFor()
    await page.close()
  })

  it("closes on Escape or a click elsewhere, then opens on another day", async () => {
    const page = await openCalendar(1440)
    await overlay(page, 5).click({ position: { x: 30, y: 90 } })
    await titleField(page).waitFor()
    await titleField(page).press("Escape")
    await titleField(page).waitFor({ state: "detached" })

    await overlay(page, 20).click({ position: { x: 30, y: 90 } })
    await titleField(page).waitFor()
    await expect.poll(() => page.getByRole("dialog").textContent()).toContain("20 Secundo")
    await page.mouse.click(700, 20)
    await titleField(page).waitFor({ state: "detached" })
    await page.close()
  })

  it("opens a full-screen dialog on phones", async () => {
    const page = await openCalendar(375)
    await overlay(page, 12).click({ position: { x: 20, y: 90 } })
    await titleField(page).waitFor()
    await expect.poll(async () => (await page.getByRole("dialog").boundingBox())?.width).toBe(375)
    await page.close()
  })
})
