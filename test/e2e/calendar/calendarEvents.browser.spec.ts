import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  addEventCategories,
  admin,
  createCalendar,
  createCategory,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

type Page = Awaited<ReturnType<typeof createPage>>

describe("calendar events page", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let world: { id: number; name: string }

  beforeAll(async () => {
    gm = await createUser("Events GM")
    world = await createWorld(gm)
  })
  afterAll(() => deleteUser(gm))

  async function openPage(path: string, user: TestUser | null = gm, width = 1440) {
    const page = await createPage(undefined, { viewport: { width, height: 800 } })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...(user?.cookies ?? []).map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(path), { waitUntil: "hydration" })
    return page
  }

  async function createFilledCalendar() {
    const calendar = await createCalendar(world.id)
    const [feasts, wars] = await Promise.all([
      createCategory(calendar.id, "feasts", "amber"),
      createCategory(calendar.id, "wars", "red")
    ])
    const [lantern, nets, siege, caravan] = await Promise.all([
      createEvent(calendar.id, "Lantern Night", undefined, { category: feasts.id }),
      createEvent(calendar.id, "Blessing of the nets", undefined, {
        category: feasts.id,
        location: "Low Harbour"
      }),
      createEvent(calendar.id, "Siege of the keep", undefined, { category: wars.id }),
      createEvent(calendar.id, "Salt caravan")
    ])
    return { calendar, feasts, wars, events: { lantern, nets, siege, caravan } }
  }

  const rowsOf = async (calendarId: number) => {
    const { data, error } = await admin
      .from("calendar_events")
      .select("title, category, hidden, location")
      .eq("calendar_id", calendarId)
      .order("title")
    if (error) throw error
    return data
  }

  const row = (page: Page, title: string) =>
    page.getByTestId("event-row").filter({ hasText: title })
  const groups = (page: Page) =>
    page.getByTestId("events-group").getByRole("heading", { level: 2 }).allTextContents()
  const trimmed = async (texts: Promise<string[]>) => (await texts).map((text) => text.trim())

  async function pick(page: Page, testId: string, option: string) {
    await page.getByTestId(testId).click()
    await page.getByRole("option", { name: option, exact: true }).click()
  }

  const categoryOption = (page: Page, name: string) =>
    page.getByTestId("event-category-option").filter({ hasText: name }).getByRole("checkbox")

  const sidewaysScroll = (page: Page) =>
    page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

  it("is reached from the calendar's sidebar, and leads back through the breadcrumb", async () => {
    const { calendar } = await createFilledCalendar()
    const page = await openPage(`/my/calendars/${calendar.id}`)

    await page.getByTestId("calendar-manage-events").click()
    await page.waitForURL(url(`/my/calendars/${calendar.id}/events`))
    await page.getByTestId("events-count").waitFor()

    expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe("Events")
    expect(await page.getByTestId("event-row").count()).toBe(4)
    const crumbs = page.locator("nav[aria-label='Breadcrumb']")
    expect(await crumbs.getByRole("link", { name: world.name }).getAttribute("href")).toBe(
      `/my/worlds/${world.id}`
    )
    await crumbs.getByRole("link", { name: calendar.name }).click()
    await page.waitForURL(url(`/my/calendars/${calendar.id}`))
    await page.getByTestId("calendar-manage-events").waitFor()
    await page.close()
  })

  it("changes the category, visibility and place of the events a filter lists", async () => {
    const { calendar, wars } = await createFilledCalendar()
    const page = await openPage(`/my/calendars/${calendar.id}/events`)

    await pick(page, "events-category", "Feasts")
    await expect.poll(() => page.getByTestId("event-row").count()).toBe(2)
    await page.getByTestId("events-select-all").click()
    expect(await page.getByTestId("events-selected").textContent()).toContain("2 events selected")

    await page.getByTestId("events-bulk-edit").click()
    await categoryOption(page, "Wars").click()
    await categoryOption(page, "Feasts").click()
    await page.getByTestId("bulk-visibility-hidden").click()
    await page.getByTestId("bulk-place-change").click()
    await page.getByTestId("bulk-new-place").fill("  The old quay ")
    expect(await page.getByTestId("bulk-places").textContent()).toContain(
      "1 of these events already has a place."
    )
    await page.getByTestId("bulk-save").click()
    await page.getByTestId("events-bulk-form").waitFor({ state: "detached" })

    expect(await rowsOf(calendar.id)).toEqual([
      {
        title: "Blessing of the nets",
        category: wars.id,
        hidden: true,
        location: "The old quay"
      },
      { title: "Lantern Night", category: wars.id, hidden: true, location: "The old quay" },
      { title: "Salt caravan", category: null, hidden: false, location: null },
      { title: "Siege of the keep", category: wars.id, hidden: false, location: null }
    ])

    await page.getByTestId("events-no-match").waitFor()
    await pick(page, "events-category", "All categories")
    await expect.poll(() => trimmed(groups(page))).toEqual(["No category", "Wars"])
    expect(await page.getByTestId("events-bulk-bar").count()).toBe(0)

    await page
      .locator("nav[aria-label='Breadcrumb']")
      .getByRole("link", { name: calendar.name })
      .click()
    await page.locator("button.event-button", { hasText: "Lantern Night" }).first().click()
    await expect.poll(() => page.locator(".event-popover").textContent()).toContain("The old quay")
    await page.close()
  })

  it("adds and removes categories, and keeps a hidden one hidden", async () => {
    const { calendar, wars, events } = await createFilledCalendar()
    const plots = await createCategory(calendar.id, "plots", "violet")
    await addEventCategories(events.lantern.id, [plots.id, wars.id], [plots.id])
    const categoriesOf = async (id: number) => {
      const { data, error } = await admin
        .from("calendar_events")
        .select(
          "category, links:calendar_event_categories_links(id:calendar_event_category_id, secret)"
        )
        .eq("id", id)
        .single()
      if (error) throw error
      return data
    }
    const page = await openPage(`/my/calendars/${calendar.id}/events`)
    await pick(page, "events-category", "Feasts")
    await expect.poll(() => page.getByTestId("event-row").count()).toBe(2)
    await page.getByTestId("events-select-all").click()
    await page.getByTestId("events-bulk-edit").click()

    expect(await categoryOption(page, "Feasts").getAttribute("aria-checked")).toBe("true")
    expect(await categoryOption(page, "Plots").getAttribute("aria-checked")).toBe("mixed")
    await categoryOption(page, "Feasts").click()
    await categoryOption(page, "Plots").click()
    await page.getByTestId("bulk-save").click()
    await page.getByTestId("events-bulk-form").waitFor({ state: "detached" })

    expect(await categoriesOf(events.lantern.id)).toEqual({
      category: wars.id,
      links: [{ id: plots.id, secret: true }]
    })
    expect(await categoriesOf(events.nets.id)).toEqual({ category: plots.id, links: [] })
    expect((await categoriesOf(events.siege.id)).category).toBe(wars.id)

    await pick(page, "events-category", "All categories")
    await expect.poll(() => trimmed(groups(page))).toEqual(["No category", "Plots", "Wars"])
    expect(await row(page, "Lantern Night").count()).toBe(2)
    expect(await row(page, "Blessing of the nets").count()).toBe(1)
    await page.close()
  })

  it("changes no event when the category was deleted in the meantime", async () => {
    const { calendar, wars } = await createFilledCalendar()
    const page = await openPage(`/my/calendars/${calendar.id}/events`)
    await page.getByTestId("events-select-all").click()
    await page.getByTestId("events-bulk-edit").click()
    await categoryOption(page, "Wars").click()
    await page.getByTestId("bulk-visibility-hidden").click()

    const { error } = await admin.from("calendar_event_categories").delete().eq("id", wars.id)
    if (error) throw error
    const before = await rowsOf(calendar.id)
    await page.getByTestId("bulk-save").click()

    await page.getByText("No event was changed. Reload the page and try again.").first().waitFor()
    expect(await rowsOf(calendar.id)).toEqual(before)
    expect(await page.getByTestId("events-bulk-form").isVisible()).toBe(true)
    await page.getByTestId("bulk-cancel").click()
    await page.getByTestId("events-bulk-form").waitFor({ state: "detached" })
    expect(await page.getByTestId("events-selected").textContent()).toContain("4 events selected")
    await page.close()
  })

  it("moves events to other dates, on the calendar at once and after a reload", async () => {
    const { calendar } = await createFilledCalendar()
    const datesOf = async () => {
      const { data, error } = await admin
        .from("calendar_events")
        .select("title, start_date, end_date")
        .eq("calendar_id", calendar.id)
        .order("title")
      if (error) throw error
      return data
    }
    const before = await datesOf()
    const shown = async (page: Page, title: string, count: number) =>
      expect.poll(() => page.locator("button.event-button", { hasText: title }).count()).toBe(count)
    const page = await openPage(`/my/calendars/${calendar.id}/events`)
    await row(page, "Siege of the keep").getByTestId("event-row-select").click()
    await row(page, "Salt caravan").getByTestId("event-row-select").click()

    await page.getByTestId("events-bulk-edit").click()
    await page.getByTestId("bulk-dates-later").click()
    await pick(page, "bulk-shift-unit", "month")
    await page.getByTestId("bulk-dates-preview").waitFor()
    await page.getByTestId("bulk-save").click()
    await page.getByTestId("events-bulk-form").waitFor({ state: "detached" })

    const after = await datesOf()
    for (const [index, { title, start_date }] of after.entries()) {
      const { month, ...rest } = before[index]!.start_date as { month: number }
      const moves = ["Salt caravan", "Siege of the keep"].includes(title)
      expect(start_date, title).toEqual({ ...rest, month: month + (moves ? 1 : 0) })
    }

    await page
      .locator("nav[aria-label='Breadcrumb']")
      .getByRole("link", { name: calendar.name })
      .click()
    await shown(page, "Lantern Night", 1)
    await shown(page, "Salt caravan", 0)
    await page.goto(page.url(), { waitUntil: "hydration" })
    await shown(page, "Lantern Night", 1)
    await shown(page, "Salt caravan", 0)
    await page.close()
  })

  it("deletes the events chosen, once it is confirmed", async () => {
    const { calendar } = await createFilledCalendar()
    await createEvent(calendar.id, "Moon market", undefined, {
      repeat: { every: 1, unit: "month" }
    })
    const titles = async () => (await rowsOf(calendar.id)).map(({ title }) => title)
    const before = await titles()
    const page = await openPage(`/my/calendars/${calendar.id}/events`)
    await row(page, "Moon market").getByTestId("event-row-select").click()
    await row(page, "Siege of the keep").getByTestId("event-row-select").click()

    await page.getByTestId("events-bulk-delete").click()
    const dialog = page.getByRole("alertdialog", { name: "Delete 2 events" })
    await dialog.waitFor()
    expect(await dialog.locator(".event-button").count()).toBe(2)
    expect(await page.getByTestId("events-delete-repeats").textContent()).toContain(
      "1 of them repeats."
    )
    await page.keyboard.press("Escape")
    await dialog.waitFor({ state: "detached" })
    expect(await titles()).toEqual(before)
    expect(await page.getByTestId("events-selected").textContent()).toContain("2 events selected")

    await page.getByTestId("events-bulk-delete").click()
    await page.getByTestId("events-delete-confirm").click()
    await dialog.waitFor({ state: "detached" })
    await page.getByText("2 events were deleted.").first().waitFor()
    expect(await titles()).toEqual(["Blessing of the nets", "Lantern Night", "Salt caravan"])
    expect(await page.getByTestId("event-row").count()).toBe(3)
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-testid")))
      .toBe("events-select-all")

    await page.getByTestId("events-select-all").click()
    await page.getByTestId("events-bulk-delete").click()
    await page.getByTestId("events-delete-confirm").click()
    await page.getByTestId("events-empty").waitFor()
    expect(await titles()).toEqual([])
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-testid")))
      .toBe("events-empty")
    await page.getByRole("button", { name: "New event" }).click()
    await page.getByRole("dialog").waitFor()
    await page.close()
  })

  it("lists 60 events on two pages, kept in the address, and selects them all", async () => {
    const calendar = await createCalendar(world.id)
    const { error } = await admin.from("calendar_events").insert(
      Array.from({ length: 60 }, (_, index) => ({
        title: `Event ${index + 1}`,
        start_date: { day: 1, month: 0, year: index + 1 },
        calendar_id: calendar.id
      }))
    )
    if (error) throw error
    await createEvent(
      calendar.id,
      "Lost festival",
      { day: 21, month: -1, year: 5 },
      { removed_months: { startDate: "Quarto" }, orphaned: true }
    )
    const address = `/my/calendars/${calendar.id}/events`
    const firstRow = async (page: Page) =>
      (await page.getByTestId("event-row").first().textContent()) ?? ""

    const page = await openPage(address)
    await expect.poll(() => page.getByTestId("event-row").count()).toBe(50)
    await page.getByTestId("events-pagination").getByText("2", { exact: true }).click()
    await page.waitForURL(url(`${address}?page=2`))
    expect(await firstRow(page)).toContain("Event 51")
    expect(await page.getByTestId("event-row").count()).toBe(10)

    await page.goto(page.url(), { waitUntil: "hydration" })
    await expect.poll(() => firstRow(page)).toContain("Event 51")
    await page.getByTestId("events-see-to-fix").click()
    await page.getByTestId("orphans-list").waitFor()
    await page.goBack()
    await expect.poll(() => firstRow(page)).toContain("Event 51")

    await page.getByTestId("events-select-all").click()
    expect(await page.getByTestId("events-selected").textContent()).toContain("60 events selected")
    await page.getByTestId("events-bulk-edit").click()
    await page.getByTestId("bulk-visibility-hidden").click()
    await page.getByTestId("bulk-save").click()
    await page.getByTestId("events-bulk-form").waitFor({ state: "detached" })

    const hidden = (await rowsOf(calendar.id)).filter((event) => event.hidden)
    expect(hidden).toHaveLength(60)
    expect(hidden.map(({ title }) => title)).not.toContain("Lost festival")

    await page.getByTestId("events-search").fill("Event 1")
    await page.waitForURL(url(address))
    await page.close()
  })

  it("is not for visitors or another account", async () => {
    const { calendar } = await createFilledCalendar()
    const other = await createUser("Events other")
    try {
      const page = await openPage(`/my/calendars/${calendar.id}/events`, other)
      await page.getByRole("heading", { name: "Calendar not found" }).waitFor()
      expect(await page.getByTestId("event-row").count()).toBe(0)
      await page.close()

      const visitor = await openPage(`/my/calendars/${calendar.id}/events`, null)
      expect(new URL(visitor.url()).pathname).not.toContain("/events")
      expect(await visitor.getByTestId("event-row").count()).toBe(0)
      await visitor.close()
    } finally {
      await deleteUser(other)
    }
  })

  it("edits several events on a phone, from the menu to the save", async () => {
    const { calendar } = await createFilledCalendar()
    const page = await openPage(`/my/calendars/${calendar.id}`, gm, 375)

    await page.getByRole("button", { name: "Menu", exact: true }).click()
    await page.getByTestId("calendar-manage-events").click()
    await page.waitForURL(url(`/my/calendars/${calendar.id}/events`))
    await row(page, "Salt caravan").getByTestId("event-row-select").click()
    await row(page, "Lantern Night").getByTestId("event-row-select").click()
    await page.getByTestId("events-bulk-bar").waitFor()
    const [edit, remove] = await Promise.all(
      ["events-bulk-edit", "events-bulk-delete"].map((id) => page.getByTestId(id).boundingBox())
    )
    expect(edit!.y).toBe(remove!.y)
    expect(await page.getByRole("button", { name: "Edit", exact: true }).isVisible()).toBe(true)
    expect(await page.getByRole("button", { name: "New event" }).isVisible()).toBe(false)
    expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0)

    await page.getByTestId("events-bulk-edit").click()
    await page.getByTestId("bulk-place-change").click()
    await page.getByTestId("bulk-new-place").fill("Ford")
    await page.getByTestId("bulk-dates-later").click()
    await page.getByTestId("bulk-dates-preview").waitFor()
    expect(
      await page.getByRole("dialog").evaluate((el) => el.scrollWidth - el.clientWidth)
    ).toBeLessThanOrEqual(0)
    const dialog = (await page.getByRole("dialog").boundingBox())!
    expect(dialog.x).toBeGreaterThanOrEqual(0)
    expect(dialog.x + dialog.width).toBeLessThanOrEqual(375)
    await page.getByTestId("bulk-save").click()
    await page.getByTestId("events-bulk-form").waitFor({ state: "detached" })

    const placed = (await rowsOf(calendar.id)).filter(({ location }) => location === "Ford")
    expect(placed.map(({ title }) => title)).toEqual(["Lantern Night", "Salt caravan"])
    await expect.poll(() => page.getByRole("button", { name: "New event" }).isVisible()).toBe(true)
    await page.close()
  })
})
