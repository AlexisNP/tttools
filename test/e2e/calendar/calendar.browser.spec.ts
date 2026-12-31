import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  admin,
  createCalendar,
  createCategory,
  createEvent,
  createShowcaseCalendar,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"
import { subnav } from "../helpers/subnav"

type Page = Awaited<ReturnType<typeof createPage>>

/** A 1440×900 English page, logged in as `user` when given */
async function openPage(path: string, user?: TestUser) {
  const page = await createPage(undefined, { viewport: { width: 1440, height: 900 } })
  await page
    .context()
    .addCookies([
      { name: "tttools_lang", value: "en", url: url("/") },
      ...(user?.cookies.map((c) => ({ ...c, url: url("/") })) ?? [])
    ])
  page.setDefaultTimeout(10_000)
  await page.goto(url(path), { waitUntil: "hydration" })
  return page
}

const eventRow = async (calendarId: number, title: string) =>
  (
    await admin
      .from("calendar_events")
      .select(
        "hidden, start_date, category:calendar_event_categories!calendar_events_category_fkey(name)"
      )
      .eq("calendar_id", calendarId)
      .eq("title", title)
      .maybeSingle()
  ).data as {
    hidden: boolean
    start_date: { month: number }
    category: { name: string } | null
  } | null

// One setup() per top-level describe: its browser context does not survive nested suites
describe("calendar in a browser, as a visitor", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  {
    let gm: TestUser
    let page: Page

    beforeAll(async () => {
      gm = await createUser("Showcase GM")
      page = await openPage(`/calendars/${(await createShowcaseCalendar(gm)).short_id}`)
    })
    afterAll(async () => {
      await deleteUser(gm)
      await page?.close()
    })

    it("navigates month by month, across the year boundary", async () => {
      const viewed = subnav(page).viewed
      const next = subnav(page).next
      const previous = subnav(page).previous
      await expect.poll(() => viewed.textContent()).toBe("Istren 3209 AH")

      await next.click()
      await expect.poll(() => viewed.textContent()).toBe("Jorvale 3209 AH")
      // The year ends with a block of extra days. Years show in the calendar's era, the
      // Harbours, which carries on the plain count
      await next.click()
      await expect.poll(() => viewed.textContent()).toBe("Lantern Night 3209 AH")
      await next.click()
      await expect.poll(() => viewed.textContent()).toBe("Auren 3210 AH")
      await previous.click()
      await previous.click()
      await previous.click()
      await expect.poll(() => viewed.textContent()).toBe("Istren 3209 AH")
    })

    it("opens the search with Ctrl + .", async () => {
      await page.keyboard.press("Control+Period")

      await expect.poll(() => page.getByRole("dialog").isVisible()).toBe(true)
      await expect
        .poll(() => page.evaluate(() => document.activeElement?.getAttribute("id")))
        .toBe("search")
      await page.getByRole("button", { name: "Close" }).last().click()
    })

    it("searches events by text and filters by category", async () => {
      await page.getByRole("button", { name: "Search" }).first().click()
      const dialog = page.getByRole("dialog")

      await dialog.getByPlaceholder("Search an event").fill("comet")
      await expect.poll(() => dialog.getByText(/comet/).count()).toBe(5)

      await dialog.getByPlaceholder("Search an event").fill("")
      await dialog.getByPlaceholder("Categories").click()
      await page.getByRole("option", { name: "Birth" }).click()
      await expect
        .poll(() => dialog.getByRole("button", { name: "Birth", exact: true }).isVisible())
        .toBe(true)

      await page.getByRole("button", { name: "Close" }).last().click()
      await expect.poll(() => dialog.isVisible()).toBe(false)
    })

    it("shows an event's details, without edit actions", async () => {
      await page.locator("button.event-button").first().click()
      const details = page.getByRole("dialog").first()

      await expect.poll(() => details.isVisible()).toBe(true)
      expect(await details.getByRole("button", { name: "Event actions" }).count()).toBe(0)
      expect(await details.getByRole("button", { name: "Report the event" }).count()).toBe(1)
      await page.keyboard.press("Escape")
    })
  }
})

describe("calendar in a browser, as the GM of a draft calendar", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  {
    let gm: TestUser
    let calendar: { id: number; short_id: string }
    let page: Page

    beforeAll(async () => {
      gm = await createUser("Browser GM")
      calendar = await createCalendar((await createWorld(gm)).id, "draft")
      await Promise.all([
        createCategory(calendar.id, "alpha", "red"),
        createCategory(calendar.id, "beta", "sky"),
        createCategory(calendar.id, "gamma", "lime")
      ])
      await createEvent(calendar.id, "Seeded event", { day: 20, month: 1, year: 5 })
      page = await openPage(`/calendars/${calendar.short_id}`, gm)
    })
    afterAll(async () => {
      // Delete first: it must run even if the page was never opened
      await deleteUser(gm)
      await page?.close()
    })

    it("creates an event with a category, a date and the hidden flag", async () => {
      await page.getByRole("button", { name: "New event" }).click()
      const dialog = page.getByRole("dialog")

      await dialog.locator("#new-event-title").fill("Created in a browser")
      await dialog.locator("#new-event-visibility").click()

      // Categories of a draft calendar are listed (they used to be invisible to the GM)
      await dialog.getByText("Add a primary category").click()
      await page.getByPlaceholder("Search categories").fill("be")
      await expect.poll(() => page.getByRole("option").allTextContents()).toEqual(["Beta"])
      await page.getByRole("option", { name: "Beta" }).click()

      await dialog.getByRole("button", { name: "10 Secundo 5" }).first().click()
      await page.getByRole("combobox").last().click()
      await page.getByRole("option", { name: "Tertio" }).click()
      await dialog.getByRole("heading").first().click() // close the date popover only

      await dialog.getByRole("button", { name: "Save" }).click()
      await expect.poll(() => dialog.isVisible()).toBe(false)

      await expect
        .poll(() => eventRow(calendar.id, "Created in a browser"))
        .toMatchObject({
          hidden: true,
          start_date: { month: 2 },
          category: { name: "beta" }
        })
    })

    it("creates an event when Enter is pressed in its title", async () => {
      await page.getByRole("button", { name: "New event" }).click()
      const dialog = page.getByRole("dialog")
      await dialog.locator(".ProseMirror").fill("By the river")
      await dialog.locator("#new-event-title").fill("Created with Enter")
      await dialog.locator("#new-event-title").press("Enter")
      await expect.poll(() => dialog.isVisible()).toBe(false)

      const { data } = await admin
        .from("calendar_events")
        .select("description")
        .eq("calendar_id", calendar.id)
        .eq("title", "Created with Enter")
        .single()
      expect(data).toEqual({ description: "<p>By the river</p>" })
    })

    it("edits an event from its details and confirms with a toast", async () => {
      await page.getByText("Seeded event").first().click()
      await page.getByRole("dialog").first().locator("menu button").first().click()
      await page.getByRole("option", { name: "Edit" }).click()

      const dialog = page.getByRole("dialog", { name: "Edit event" })
      await dialog.getByText("Add a primary category").click()
      await page.getByRole("option", { name: "Gamma" }).click()
      await dialog.getByRole("button", { name: "Save" }).click()

      await expect
        .poll(() => page.getByText('Event "Seeded event" was updated.').first().isVisible())
        .toBe(true)
      expect((await eventRow(calendar.id, "Seeded event"))?.category).toEqual({ name: "gamma" })
    })

    it("deletes an event after confirmation", async () => {
      await page.keyboard.press("Escape")
      await page.getByText("Seeded event").first().click()
      await page.getByRole("dialog").first().locator("menu button").first().click()
      await page.getByRole("option", { name: "Delete" }).click()

      const confirm = page.getByRole("alertdialog")
      await expect.poll(() => confirm.textContent()).toContain("Delete this event")
      await confirm.getByRole("button").last().click()

      await expect
        .poll(() => page.getByText('The event "Seeded event" was deleted.').first().isVisible())
        .toBe(true)
      expect(await eventRow(calendar.id, "Seeded event")).toBeNull()
    })

    it("switches between light and dark themes from the user menu", async () => {
      const pick = async (theme: "Light" | "Dark") => {
        await page.locator("button:has(#user-avatar)").click()
        await page.getByRole("menuitem", { name: "Appearance" }).first().hover()
        await page
          .getByRole("menu", { name: "Appearance" })
          .getByRole("menuitem", { name: theme })
          .hover()
        await page.keyboard.press("Enter")
        await page.keyboard.press("Escape")
        await page.keyboard.press("Escape")
        return page.evaluate(() => document.documentElement.className)
      }

      expect(await pick("Light")).toContain("light")
      expect(await pick("Dark")).toContain("dark")
    })
  }
})
