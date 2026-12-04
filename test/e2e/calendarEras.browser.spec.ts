import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  admin,
  createCalendar,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  uid,
  type TestUser
} from "./helpers/supabase"
import { subnav } from "./helpers/subnav"

type Page = Awaited<ReturnType<typeof createPage>>

/**
 * Eras, in a browser: a calendar of Primo (30 days), Secundo (28) and Tertio (31). The Moons
 * (AL) run from 1 Primo 3 to 12 Secundo 5, count their years from 1 and end their year: the
 * rest of year 5 never happens. The New Age (AN) starts the next day, 1 Primo 6, as year 1.
 * Today is 10 Secundo 5, year 3 AL.
 */
describe("eras", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let worldId: number

  const moons = {
    name: "Âge des Lunes",
    acronym: "AL",
    start: { day: 1, month: 0, year: 3 },
    end: { day: 12, month: 1, year: 5 },
    resetYears: true,
    endsYear: true
  }
  const newAge = {
    name: "Nouvel Âge",
    acronym: "AN",
    start: { day: 1, month: 0, year: 6 },
    resetYears: true,
    endsYear: false
  }

  /** A calendar with these eras, and an event on 5 Secundo 5 */
  async function createErasCalendar(name = `Calendrier ${uid()}`) {
    const calendar = await createCalendar(worldId, "published", { name, eras: [moons, newAge] })
    await createEvent(calendar.id, "Fête des lunes", { day: 5, month: 1, year: 5 })
    return calendar
  }

  beforeAll(async () => {
    gm = await createUser("Eras GM")
    worldId = (await createWorld(gm)).id
  })
  afterAll(() => deleteUser(gm))

  async function openPage(path: string, { width = 1440, asGm = false } = {}) {
    const page = await createPage(undefined, { viewport: { width, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...(asGm ? gm.cookies.map((c) => ({ ...c, url: url("/") })) : [])
      ])
    await page.goto(url(path), { waitUntil: "hydration" })
    return page
  }

  /** The day numbers of the month view */
  const dayNumbers = (page: Page) =>
    page.getByTestId("month-row").locator("button > span:first-child").allTextContents()

  describe("in the calendar views", () => {
    let page: Page

    beforeAll(async () => {
      const { short_id } = await createErasCalendar()
      page = await openPage(`/calendars/${short_id}`)
    })
    afterAll(() => page?.close())

    it("shows years in their era, with the era in full as a tooltip", async () => {
      const { viewed } = subnav(page)

      await expect.poll(() => viewed.textContent()).toBe("Secundo 3 AL")
      expect(await viewed.getAttribute("title")).toBe("Era: Âge des Lunes (AL)")
      const heading = page.locator("h1")
      expect((await heading.textContent())!.trim()).toBe("10 Secundo 3 AL")
      expect(await heading.getAttribute("title")).toBe("Era: Âge des Lunes (AL)")
    })

    it("ends the month and the year with the era, and marks its last day", async () => {
      await expect
        .poll(async () => (await dayNumbers(page)).map((day) => day.trim()))
        .toEqual(Array.from({ length: 12 }, (_, i) => `${i + 1}`))

      const mark = page.getByTestId("era-mark")
      expect(await mark.count()).toBe(1)
      expect(await mark.getAttribute("title")).toBe("Âge des Lunes (AL) ends, and the year with it")
      expect(await mark.getByTestId("era-end").count()).toBe(1)
      expect(await page.locator("button.event-button", { hasText: "Fête des lunes" }).count()).toBe(
        1
      )
    })

    it("goes from the era's last month to the next era's first, skipping the removed days", async () => {
      const { viewed, next, previous } = subnav(page)

      await next.click()
      await expect.poll(() => viewed.textContent()).toBe("Primo 1 AN")
      const mark = page.getByTestId("era-mark")
      await expect.poll(() => mark.getAttribute("title")).toBe("Nouvel Âge (AN) starts")
      expect(await mark.getByTestId("era-start").count()).toBe(1)

      await previous.click()
      await expect.poll(() => viewed.textContent()).toBe("Secundo 3 AL")
    })

    it("tells the year view the year is cut short", async () => {
      await page.getByRole("button", { name: "Calendar options" }).first().click()
      await page.getByRole("menuitem", { name: "Display" }).first().hover()
      await page.getByRole("menuitem", { name: "Yearly" }).first().click()

      await expect.poll(() => subnav(page).viewed.textContent()).toBe("Year 3 AL")
      // Primo and 12 days of Secundo
      await expect
        .poll(() => page.getByTestId("short-year").textContent())
        .toContain("Year cut short by an era · 42 days")
    })
  })

  it("leaves out events on removed days", async () => {
    const calendar = await createErasCalendar()
    await createEvent(calendar.id, "Jour perdu", { day: 20, month: 1, year: 5 })
    const page = await openPage(`/calendars/${calendar.short_id}`)

    await expect
      .poll(() => page.locator("button.event-button", { hasText: "Fête des lunes" }).count())
      .toBe(1)
    expect(await page.locator("button.event-button", { hasText: "Jour perdu" }).count()).toBe(0)
    await page.close()
  })

  it("keeps the month view within a phone's width", async () => {
    const { short_id } = await createErasCalendar()
    const page = await openPage(`/calendars/${short_id}`, { width: 375 })

    await expect.poll(() => subnav(page).viewed.textContent()).toBe("Secundo 3 AL")
    expect(await page.getByTestId("era-mark").isVisible()).toBe(true)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
      )
    ).toBe(true)
    await page.close()
  })

  it("enters an event's date as a year of an era", async () => {
    const calendar = await createErasCalendar()
    const page = await openPage(`/calendars/${calendar.short_id}`, { asGm: true })

    await page.getByRole("button", { name: "New event" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.locator("#new-event-title").fill("Couronnement")

    // Today, 10 Secundo 3 AL: year 3 of the New Age instead, plain year 8
    await dialog
      .getByRole("button", { name: /10 Secundo 3 AL/ })
      .first()
      .click()
    const year = page.getByTestId("date-year")
    await expect.poll(() => year.inputValue()).toBe("3")
    await page.getByRole("combobox", { name: "Era" }).click()
    await page.getByRole("option", { name: "Nouvel Âge (AN)" }).click()
    await expect.poll(() => year.inputValue()).toBe("3")
    await expect
      .poll(() => dialog.getByRole("button", { name: /Secundo 3 AN/ }).count())
      .toBeGreaterThan(0)

    // Year 5 of the Moons does not hold the date: the year it falls in is told
    await page.getByRole("combobox", { name: "Era" }).click()
    await page.getByRole("option", { name: "Âge des Lunes (AL)" }).click()
    await year.fill("5")
    await expect
      .poll(() => page.getByTestId("date-era-year").textContent())
      .toContain("That is year 2 AN")

    // Closes the date's panel
    await dialog.locator("#new-event-title").click()
    await dialog.getByRole("button", { name: "Save" }).click()
    await expect.poll(() => dialog.isVisible()).toBe(false)

    const { data: event } = await admin
      .from("calendar_events")
      .select("start_date")
      .eq("calendar_id", calendar.id)
      .eq("title", "Couronnement")
      .single()
    expect(event!.start_date).toEqual({ day: 10, month: 1, year: 7 })
    await page.close()
  })

  describe("in the calendar forms", () => {
    /** The world page, with the Update form of a calendar open on its eras tab */
    async function openUpdateForm(name: string) {
      const page = await openPage(`/my/worlds/${worldId}`, { asGm: true })
      const card = page.locator("li", { hasText: name })
      await card.hover()
      await card.locator(".absolute button").first().click()
      const dialog = page.getByRole("alertdialog")
      await dialog.getByRole("tab", { name: "Eras" }).click()
      return { page, dialog }
    }
    const stored = async (id: number) =>
      (await admin.from("calendars").select("eras").eq("id", id).single()).data!.eras

    it("creates a calendar with an era, its acronym from its name", async () => {
      const name = `Calendrier ${uid()}`
      const page = await openPage(`/my/worlds/${worldId}`, { asGm: true })
      await page
        .locator("li", { has: page.getByText(/Add (a|your first) calendar/) })
        .locator("button")
        .first()
        .click()
      const dialog = page.getByRole("alertdialog")
      await dialog.locator("#new-calendar-name").fill(name)

      // The eras tab comes right after the seasons
      const tabs = (await dialog.getByRole("tab").allTextContents()).map((tab) => tab.trim())
      expect(tabs.indexOf("Eras")).toBe(tabs.indexOf("Seasons") + 1)

      await dialog.getByRole("tab", { name: "Months" }).click()
      for (const month of ["Primo", "Secundo"]) {
        await dialog.locator("#new-month-name").fill(month)
        await dialog.locator("#new-month-days").fill("30")
        await dialog
          .locator("#new-month-days")
          .locator("xpath=../following-sibling::div//button")
          .first()
          .click()
      }

      await dialog.getByRole("tab", { name: "Eras" }).click()
      await dialog.getByTestId("new-era-name").fill("Âge des Lunes")
      await dialog.getByTestId("add-era").click()
      await expect.poll(() => dialog.getByTestId("era-acronym").inputValue()).toBe("AL")
      await dialog.getByTestId("era-reset-years").click()
      await expect
        .poll(() => dialog.getByTestId("eras-preview").locator("li").allTextContents())
        .toEqual(["AL: from 1 Primo 0, years 1 onward."])

      await dialog.getByRole("button", { name: "Save" }).click()
      await expect.poll(() => dialog.isVisible()).toBe(false)

      const { data: calendar } = await admin
        .from("calendars")
        .select("eras")
        .eq("name", name)
        .single()
      expect(calendar!.eras).toEqual([
        {
          name: "Âge des Lunes",
          acronym: "AL",
          start: { day: 1, month: 0, year: 0 },
          resetYears: true,
          endsYear: false
        }
      ])
      await page.close()
    })

    it("refuses today on a day an era removes", async () => {
      const name = `Calendrier ${uid()}`
      await createErasCalendar(name)
      const { page, dialog } = await openUpdateForm(name)

      // The Moons ending on 3 Secundo 5: today, the 10th, would never happen
      await dialog
        .getByRole("button", { name: "Show or hide the options of Âge des Lunes" })
        .click()
      await dialog.getByRole("button", { name: "End of Âge des Lunes: 12 Secundo" }).click()
      await page.getByTestId("era-date-day-option").filter({ hasText: /^3$/ }).click()

      await expect.poll(() => dialog.getByTestId("today-removed").isVisible()).toBe(true)
      expect(await dialog.getByRole("button", { name: "Save" }).isDisabled()).toBe(true)
      // Without ending its year, the days after it are back
      await dialog.getByTestId("era-ends-year").click()
      await expect.poll(() => dialog.getByTestId("today-removed").count()).toBe(0)
      expect(await dialog.getByRole("button", { name: "Save" }).isDisabled()).toBe(false)
      await page.close()
    })

    it("ends an era early, warns about its events, and marks them as orphaned", async () => {
      const name = `Calendrier ${uid()}`
      const calendar = await createErasCalendar(name)
      await createEvent(calendar.id, "Fête tardive", { day: 20, month: 1, year: 7 })
      const { page, dialog } = await openUpdateForm(name)

      // The New Age ends on 10 Primo 7, and the year with it
      await dialog.getByRole("button", { name: "Show or hide the options of Nouvel Âge" }).click()
      await dialog.getByTestId("era-add-end").click()
      await dialog.getByRole("button", { name: "End of Nouvel Âge: 1 Primo" }).click()
      await page.getByTestId("era-date-day-option").filter({ hasText: /^10$/ }).click()
      await dialog.getByTestId("era-ends-year").click()
      await expect
        .poll(() => dialog.getByTestId("eras-preview").locator("li").allTextContents())
        .toEqual([
          "AL: 1 Primo 3 → 12 Secundo 5, years 1 to 3. The rest of year 5 never happens.",
          "AN: 1 Primo 6 → 10 Primo 7, years 1 to 2. The rest of year 7 never happens."
        ])

      const stranded = dialog.getByTestId("stranded-events")
      await expect.poll(() => stranded.textContent()).toContain("Fête tardive")
      expect(await stranded.textContent()).not.toContain("Fête des lunes")

      await dialog.getByRole("button", { name: "Save" }).click()
      await expect.poll(() => dialog.isVisible()).toBe(false)

      expect((await stored(calendar.id))[1]).toEqual({
        ...newAge,
        end: { day: 10, month: 0, year: 7 },
        endsYear: true
      })
      const { data: events } = await admin
        .from("calendar_events")
        .select("title, orphaned")
        .eq("calendar_id", calendar.id)
        .order("title")
      expect(events).toEqual([
        { title: "Fête des lunes", orphaned: false },
        { title: "Fête tardive", orphaned: true }
      ])
      await page.close()
    })
  })
})
