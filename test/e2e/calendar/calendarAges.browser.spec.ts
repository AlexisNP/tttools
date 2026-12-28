import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  createCalendar,
  createCharacter,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  today,
  type TestUser
} from "../helpers/supabase"
import { openCalendarOptions } from "../helpers/calendarOptions"

type Page = Awaited<ReturnType<typeof createPage>>

describe("characters' ages on a calendar", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let calendar: { id: number; short_id: string }

  beforeAll(async () => {
    gm = await createUser("Alma")
    const world = await createWorld(gm)
    calendar = await createCalendar(world.id)
    const born = (name: string, age: number) =>
      createCharacter(world.id, name, {
        calendar_id: calendar.id,
        birth: { ...today, day: 15, year: today.year - age }
      })
    await Promise.all([born("Ysolde Marrow", 34), born("Hask", 71)])
    await createEvent(
      calendar.id,
      "Siege of Gullhaven",
      { ...today, day: 14 },
      {
        end_date: { ...today, day: 16 }
      }
    )
  })
  afterAll(() => deleteUser(gm))

  async function open(width: number) {
    const page = await createPage(undefined, { viewport: { width, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((cookie) => ({ ...cookie, url: url("/") }))
      ])
    await page.goto(url(`/my/calendars/${calendar.id}`), { waitUntil: "hydration" })
    return page
  }

  const tile = (page: Page) => page.getByRole("button", { name: /Siege of Gullhaven/ }).first()
  const card = (page: Page) => page.locator(".event-popover")
  const pin = (page: Page, name: string) => page.getByRole("button", { name: `Pin ${name}` })
  const agesDate = (page: Page) => page.getByTestId("calendar-ages-date").textContent()

  it("shows them from an event, pinned while its card stays open", async () => {
    const page = await open(1440)
    await tile(page).click()
    expect(await card(page).getByTestId("event-ages-row").count()).toBe(0)

    await card(page).getByRole("button", { name: "See all ages" }).click()
    await expect.poll(() => agesDate(page)).toContain("14 Secundo 5")
    await pin(page, "Ysolde Marrow").click()
    await card(page).getByText("33 → 34").waitFor()
    expect(await card(page).getByTestId("event-ages-row").count()).toBe(1)

    await page.getByTestId("calendar-ages-search").fill("hask")
    await page.keyboard.press("Delete")
    await card(page).getByText("33 → 34").waitFor()
    expect(await page.getByRole("alertdialog").count()).toBe(0)

    await page.goto(page.url(), { waitUntil: "hydration" })
    await tile(page).click()
    await card(page).getByText("33 → 34").waitFor()
    await page.close()
  })

  it("opens the sheet on them on a phone, and gives the focus back", async () => {
    const page = await open(375)
    await tile(page).click()
    await card(page).getByRole("button", { name: "See all ages" }).click()

    const sheet = page.getByRole("dialog").filter({ has: page.getByTestId("calendar-ages") })
    await sheet.waitFor()
    await card(page).waitFor({ state: "detached" })
    expect(await agesDate(page)).toContain("14 Secundo 5")
    expect(await sheet.evaluate((element) => element.contains(document.activeElement))).toBe(true)

    await page.keyboard.press("Escape")
    await sheet.waitFor({ state: "detached" })
    await expect
      .poll(() => tile(page).evaluate((element) => element === document.activeElement))
      .toBe(true)
    await page.close()
  })

  it("leaves them out of events when turned off, after a reload too", async () => {
    const page = await open(1440)
    const options = await openCalendarOptions(page)
    await options.getByRole("switch", { name: /Show ages in events/ }).click()
    await page.keyboard.press("Escape")

    await page.goto(page.url(), { waitUntil: "hydration" })
    await tile(page).click()
    await card(page).getByText("Siege of Gullhaven").waitFor()
    expect(await card(page).getByTestId("event-ages").count()).toBe(0)
    expect(await page.getByTestId("calendar-sidebar-tab-ages").count()).toBe(1)
    await page.close()
  })
})
