import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  admin,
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
  let moderator: TestUser
  let calendar: { id: number; short_id: string }

  beforeAll(async () => {
    ;[gm, moderator] = await Promise.all([createUser("Alma"), createUser("Moderator", "moderator")])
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
  afterAll(() => Promise.all([gm, moderator].map(deleteUser)))

  async function open(
    width: number,
    user: TestUser | null = gm,
    path = `/my/calendars/${calendar.id}`
  ) {
    const page = await createPage(undefined, { viewport: { width, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...(user?.cookies ?? []).map((cookie) => ({ ...cookie, url: url("/") }))
      ])
    await page.goto(url(path), { waitUntil: "hydration" })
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

  it("keeps the GM's secrets from others, as the guest preview does", async () => {
    const world = await createWorld(gm)
    const secrets = await createCalendar(world.id)
    const on = (day: number, year: number) => ({ day, month: 1, year })
    const add = (name: string, extra: object) =>
      createCharacter(world.id, name, { calendar_id: secrets.id, ...extra })
    const [mortal, foundling] = await Promise.all([
      add("Mortal", { birth: on(3, 2) }),
      add("Foundling", { death: on(22, 5) }),
      add("Orsel", { birth: { day: 1, month: -1, year: 1 } }),
      add("Secret spy", { hidden: true, birth: on(4, 1) }),
      add("Secret insult", { birth: on(7, 1), moderation_hidden_at: new Date().toISOString() })
    ])
    await createEvent(secrets.id, "Harvest fair", on(24, 5))
    const { error } = await admin.from("character_hidden_dates").insert([
      { character_id: mortal.id, birth: null, death: on(20, 5) },
      { character_id: foundling.id, birth: on(6, -987654), death: null }
    ])
    expect(error).toBeNull()

    const tab = (page: Page) => page.getByTestId("calendar-sidebar-tab-ages")
    const rows = async (page: Page, list: "calendar" | "event") =>
      (await page.getByTestId(`${list}-ages-row`).allInnerTexts()).map((row) =>
        row.trim().replace(/\s+/g, " ")
      )
    const forVisitors = ["Mortal 3", "Orsel Birth year only 3 or 4"]
    const fair = (page: Page) => page.getByRole("button", { name: "Harvest fair" })

    for (const user of [null, moderator]) {
      const page = await open(1440, user, `/calendars/${secrets.short_id}`)
      await tab(page).click()
      await pin(page, "Mortal").click()
      await fair(page).click()
      await expect.poll(() => rows(page, "event")).toEqual(["Mortal 3"])
      expect(await agesDate(page)).toContain("24 Secundo 5")
      expect(await rows(page, "calendar")).toEqual(forVisitors)
      expect(await page.content()).not.toMatch(/Secret (spy|insult)|987654/)
      await page.close()
    }

    const page = await open(1440, gm, `/my/calendars/${secrets.id}`)
    await tab(page).click()
    for (const name of ["Mortal", "Foundling", "Secret spy"]) await pin(page, name).click()
    await fair(page).click()
    await expect
      .poll(() => rows(page, "event"))
      .toEqual([
        "Foundling Died at 987659, on 22 Secundo 5 Birth hidden from visitors",
        "Mortal Died at 3, on 20 Secundo 5 Death hidden from visitors",
        "Secret spy Private character 4"
      ])
    expect((await rows(page, "calendar")).join()).toContain("Secret insult")
    await page.keyboard.press("Escape")

    const options = await openCalendarOptions(page)
    await options.getByTestId("options-guest-preview").click()
    await page.keyboard.press("Escape")
    await options.waitFor({ state: "detached" })
    expect(await rows(page, "calendar")).toEqual(forVisitors)
    await fair(page).click()
    await expect.poll(() => rows(page, "event")).toEqual(["Mortal 3"])
    await page.close()
  })
})
