import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  admin,
  createCalendar,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

describe("calendar search, with many results", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let shortId: string

  beforeAll(async () => {
    gm = await createUser("Search GM")
    const calendar = await createCalendar((await createWorld(gm)).id)
    shortId = calendar.short_id
    await admin
      .from("calendar_events")
      .insert(
        Array.from({ length: 200 }, (_, index) => ({
          title: `Fair ${index + 1}`,
          start_date: { day: 1 + (index % 28), month: 1, year: 5 },
          calendar_id: calendar.id
        }))
      )
      .throwOnError()
  })
  afterAll(() => deleteUser(gm))

  async function openSearch(width: number) {
    const page = await createPage(undefined, { viewport: { width, height: 800 } })
    page.setDefaultTimeout(10_000)
    await page.context().addCookies([{ name: "tttools_lang", value: "en", url: url("/") }])
    await page.goto(url(`/calendars/${shortId}`), { waitUntil: "hydration" })
    await page.keyboard.press("Control+Period")
    const dialog = page.getByRole("dialog")
    await dialog.locator("li h2").first().waitFor()
    await expect.poll(async () => (await dialog.boundingBox())!.y).toBeLessThanOrEqual(40)
    return { page, dialog }
  }

  it.each([375, 1440])("keeps its close button clear of the text field at %spx", async (width) => {
    const { page, dialog } = await openSearch(width)
    const field = (await dialog.locator("#search").boundingBox())!
    const close = (await dialog.getByRole("button", { name: "Close" }).boundingBox())!
    expect(close.x).toBeGreaterThanOrEqual(field.x + field.width)

    await dialog.getByRole("button", { name: "Close" }).click()
    await expect.poll(() => dialog.count()).toBe(0)
    await page.close()
  })

  it.each([320, 375, 1440])("shows its page buttons whole at %spx", async (width) => {
    const { page, dialog } = await openSearch(width)
    const pagination = dialog.getByRole("navigation")
    const expectWhole = async () => {
      const frame = (await dialog.boundingBox())!
      for (const button of await pagination.getByRole("button").all()) {
        const box = (await button.boundingBox())!
        expect(box.x).toBeGreaterThanOrEqual(frame.x)
        expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width)
      }
    }

    await expectWhole()
    await pagination.getByRole("button", { name: "Last Page" }).click()
    for (let current = 10; current > 5; current--) {
      const button = pagination.getByRole("button", { name: `Page ${current}`, exact: true })
      await expect.poll(() => button.getAttribute("aria-current")).toBe("page")
      await expectWhole()
      await pagination.getByRole("button", { name: "Previous Page" }).click()
    }
    await page.close()
  })
})
