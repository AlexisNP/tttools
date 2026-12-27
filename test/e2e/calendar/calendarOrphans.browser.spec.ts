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

type Page = Awaited<ReturnType<typeof createPage>>

/**
 * Orphaned and broken events, in a browser: calendars of Primo (30 days), Secundo (28) and
 * Tertio (31), today on 10 Primo 5 so that Secundo can be removed.
 */
describe("orphaned events", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let world: { id: number; name: string }

  const today = { day: 10, month: 0, year: 5 }

  beforeAll(async () => {
    gm = await createUser("Orphans GM")
    world = await createWorld(gm)
  })
  afterAll(() => deleteUser(gm))

  async function openPage(path: string, width = 1440) {
    const page = await createPage(undefined, { viewport: { width, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(path), { waitUntil: "hydration" })
    return page
  }

  /** Opens the calendar edit form from the calendar page's header; returns its dialog */
  async function openCalendarForm(page: Page) {
    await page.getByTestId("edit-calendar").click()
    const dialog = page.getByRole("alertdialog")
    await dialog.getByRole("tab", { name: "Months" }).click()
    return dialog
  }

  const countBadge = (page: Page) =>
    page.getByTestId("calendar-manage-events").getByTestId("count-badge")

  /** Goes from the calendar's sidebar to its events, then to those to fix */
  async function openOrphans(page: Page, calendarId: number) {
    await page.getByTestId("calendar-manage-events").click()
    await page.waitForURL(url(`/my/calendars/${calendarId}/events`))
    await page.getByTestId("events-see-to-fix").click()
    await page.waitForURL(url(`/my/calendars/${calendarId}/events/orphans`))
  }

  const eventRow = async (id: number) =>
    (
      await admin
        .from("calendar_events")
        .select("start_date, end_date, removed_months, orphaned")
        .eq("id", id)
        .maybeSingle()
    ).data

  describe("of a removed month", () => {
    let page: Page
    let calendarId: number
    let fairId: number
    let duelId: number

    beforeAll(async () => {
      calendarId = (await createCalendar(world.id, "published", { today })).id
      fairId = (await createEvent(calendarId, "Secundo fair", { day: 3, month: 1, year: 5 })).id
      duelId = (await createEvent(calendarId, "Secundo duel", { day: 7, month: 1, year: 5 })).id
      page = await openPage(`/my/calendars/${calendarId}`)
    })
    afterAll(() => page?.close())

    it("are kept when their month is removed, and counted in the calendar sidebar", async () => {
      await page.getByTestId("calendar-manage-events").waitFor()
      expect(await countBadge(page).count()).toBe(0)
      const dialog = await openCalendarForm(page)

      await dialog.getByRole("button", { name: "Remove Secundo from this calendar" }).click()
      await expect
        .poll(() => dialog.getByTestId("month-has-events").textContent())
        .toContain("Secundo holds events. They will be kept as orphaned events")
      expect(await dialog.getByTestId("orphans-hint").isVisible()).toBe(true)
      await dialog.getByRole("button", { name: "Save" }).click()
      await expect.poll(() => dialog.isVisible()).toBe(false)

      await expect
        .poll(async () => (await eventRow(fairId))?.removed_months)
        .toEqual({
          startDate: "Secundo"
        })
      await expect.poll(() => countBadge(page).textContent()).toBe("2")
      expect(await page.getByTestId("calendar-manage-events").getAttribute("aria-label")).toBe(
        "Manage events, 2 events to fix"
      )
    })

    it("are listed on their own page, with the breadcrumbs and the regular sidebar", async () => {
      await openOrphans(page, calendarId)
      await page.getByTestId("orphans-list").waitFor()

      expect(await page.getByRole("heading", { level: 1 }).textContent()).toContain(
        "Orphaned events"
      )
      const crumbs = page.locator("nav[aria-label='Breadcrumb']")
      expect(await crumbs.getByRole("link", { name: world.name }).getAttribute("href")).toBe(
        `/my/worlds/${world.id}`
      )
      expect(await crumbs.getByRole("link", { name: /^Calendar / }).getAttribute("href")).toBe(
        `/my/calendars/${calendarId}`
      )
      expect(await crumbs.getByRole("link", { name: "Events" }).getAttribute("href")).toBe(
        `/my/calendars/${calendarId}/events`
      )
      expect(await crumbs.textContent()).toContain("Orphans")
      expect(await page.getByTestId("calendar-sidebar").count()).toBe(0)

      const card = page.getByTestId(`orphan-${fairId}`)
      expect(await card.getByTestId("orphan-old-date").textContent()).toBe("Was on 3 Secundo 5")
      expect(await card.getByTestId("orphan-reason").textContent()).toContain(
        "Its month was deleted."
      )
    })

    it("are moved to a date that exists, and leave the list", async () => {
      await page.getByTestId(`orphan-${fairId}`).getByTestId("orphan-move").click()
      const dialog = page.getByRole("dialog", { name: "Edit event" })
      // The deleted month gives the year's first month
      await dialog.getByRole("button", { name: "3 Primo 5" }).click()
      await page.getByRole("button", { name: "15", exact: true }).click()
      await page.keyboard.press("Escape")
      await dialog.getByRole("button", { name: "15 Primo 5" }).waitFor()
      await dialog.getByRole("button", { name: "Save" }).click()
      await expect.poll(() => dialog.isVisible()).toBe(false)

      await expect.poll(() => page.getByTestId(`orphan-${fairId}`).count()).toBe(0)
      expect(await eventRow(fairId)).toEqual({
        start_date: { day: 15, month: 0, year: 5 },
        end_date: null,
        removed_months: null,
        orphaned: false
      })
    })

    it("are deleted, and the page says when nothing is left", async () => {
      await page.getByTestId(`orphan-${duelId}`).getByTestId("orphan-delete").click()
      const confirm = page.getByRole("alertdialog")
      await expect.poll(() => confirm.textContent()).toContain("Delete this event")
      await confirm.getByRole("button").last().click()

      await page.getByTestId("orphans-empty").waitFor()
      expect(await eventRow(duelId)).toBeNull()

      await page.getByTestId("orphans-back").click()
      await page.waitForURL(url(`/my/calendars/${calendarId}`))
      await page
        .locator("button.event-button", { hasText: "Secundo fair" })
        .first()
        .waitFor({ timeout: 10_000 })
      await page.getByTestId("calendar-manage-events").waitFor()
      expect(await countBadge(page).count()).toBe(0)
    })
  })

  describe("whose dates no longer fit together", () => {
    let page: Page
    let calendarId: number
    let warId: number

    beforeAll(async () => {
      calendarId = (await createCalendar(world.id, "published", { today })).id
      warId = (
        await createEvent(
          calendarId,
          "Long war",
          { day: 25, month: 0, year: 5 },
          { end_date: { day: 3, month: 1, year: 5 } }
        )
      ).id
    })
    afterAll(() => page?.close())

    it("are listed apart when months are swapped under them, and stay on the calendar", async () => {
      // Pages open in tests: the test context is only set during them, after the first one
      page = await openPage(`/my/calendars/${calendarId}`)
      const dialog = await openCalendarForm(page)
      const row = (name: string) => dialog.locator("li:has(.handle)", { hasText: name })

      await row("Secundo").locator(".handle").dragTo(row("Primo").locator(".handle"))
      const warning = dialog.getByTestId("broken-events")
      await expect.poll(() => warning.textContent()).toContain("Long war")
      expect(await dialog.getByTestId("stranded-events").count()).toBe(0)
      await dialog.getByRole("button", { name: "Save" }).click()
      await expect.poll(() => dialog.isVisible()).toBe(false)

      await expect.poll(() => countBadge(page).textContent()).toBe("1")
    })

    it("are fixed from the Events to fix tab", async () => {
      await openOrphans(page, calendarId)

      // Orphaned events are the default tab, even when only broken events are listed
      const orphanedTab = page.getByTestId("orphans-tab-orphaned")
      await expect.poll(() => orphanedTab.getAttribute("data-state")).toBe("active")
      expect(await page.getByText("No orphaned events.").isVisible()).toBe(true)

      await page.getByTestId("orphans-tab-broken").click()
      const card = page.getByTestId(`orphan-${warId}`)
      expect(await card.getByTestId("orphan-reason").textContent()).toContain(
        "The end date is before the start date."
      )

      await card.getByTestId("orphan-move").click()
      const dialog = page.getByRole("dialog", { name: "Edit event" })
      // The end before the start is dropped: the start alone can be saved
      await expect.poll(() => dialog.getByRole("button", { name: "End date" }).count()).toBe(1)
      await dialog.getByRole("button", { name: "Save" }).click()
      await expect.poll(() => dialog.isVisible()).toBe(false)

      // Nothing left in either tab
      await page.getByTestId("orphans-empty").waitFor()
      expect(await eventRow(warId)).toMatchObject({
        start_date: { day: 25, month: 1, year: 5 },
        end_date: null
      })
    })
  })

  it("fit a phone's width, and are reached from the menu", async () => {
    const { id } = await createCalendar(world.id, "published", { today })
    await createEvent(
      id,
      "Lost festival",
      { day: 21, month: -1, year: 5 },
      { removed_months: { startDate: "Quarto" }, orphaned: true }
    )

    const page = await openPage(`/my/calendars/${id}`, 375)
    await page.getByRole("button", { name: "Menu", exact: true }).click()
    expect(await countBadge(page).textContent()).toBe("1")
    await openOrphans(page, id)
    await expect.poll(() => page.getByRole("dialog").count()).toBe(0)
    await page.getByTestId("orphans-list").waitFor()

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    ).toBe(0)
    expect(await page.getByTestId("orphan-old-date").textContent()).toBe("Was on 21 Quarto 5")
    await page.close()
  })
})
