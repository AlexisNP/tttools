import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  admin,
  createCalendar,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  seedCalendarShortId,
  type TestUser
} from "./helpers/supabase"
import { subnav } from "./helpers/subnav"

type Page = Awaited<ReturnType<typeof createPage>>

describe("repeated events, in the month view", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let page: Page
  let eventId: number
  let calendarId: number
  const councilRow = async () =>
    (
      await admin
        .from("calendar_events")
        .select("repeat")
        .eq("calendar_id", calendarId)
        .eq("title", "Council")
        .maybeSingle()
    ).data

  beforeAll(async () => {
    gm = await createUser("Repeat GM")
    // "today" is 10 Secundo 5; months are Primo (30), Secundo (28), Tertio (31)
    const calendar = await createCalendar((await createWorld(gm)).id)
    calendarId = calendar.id
    eventId = (
      await createEvent(
        calendar.id,
        "Market days",
        { day: 3, month: 0, year: 5 },
        { end_date: { day: 4, month: 0, year: 5 }, repeat: { unit: "month", every: 1 } }
      )
    ).id

    page = await createPage(undefined, { viewport: { width: 1440, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(`/calendars/${calendar.short_id}`), { waitUntil: "hydration" })
  })
  afterAll(async () => {
    await deleteUser(gm)
    await page?.close()
  })

  const bars = () => page.locator("button.event-button", { hasText: "Market days" })
  const spans = () =>
    bars().evaluateAll((buttons) =>
      buttons.map((b) => (b.parentElement as HTMLElement).style.gridColumn.replace(/\s+/g, " "))
    )
  const next = () => subnav(page).next

  it("draws the occurrence of each month on its own days", async () => {
    await expect.poll(() => spans()).toEqual(["3 / span 2"])

    await next().click()
    await expect.poll(() => spans()).toEqual(["3 / span 2"])
  })

  it("gives an uncategorised event a visible bar", async () => {
    // The bar and the page share a background colour when it has none
    const colours = await bars()
      .first()
      .evaluate((b) => [
        getComputedStyle(b).backgroundColor,
        getComputedStyle(document.body).backgroundColor
      ])
    expect(colours[0]).not.toBe(colours[1])
    expect(colours[0]).not.toBe("rgba(0, 0, 0, 0)")
  })

  it("cannot be dragged", async () => {
    expect(await bars().first().getAttribute("draggable")).toBe("false")
  })

  it("edits the saved event from an occurrence, not the occurrence's dates", async () => {
    await bars().first().click()
    const details = page.locator(".event-popover")
    await expect.poll(() => details.textContent()).toContain("Tertio")

    await details.locator("menu button").first().click()
    await page.getByRole("option", { name: "Edit" }).click()
    const dialog = page.getByRole("dialog", { name: "Edit event" })
    await expect
      .poll(() => dialog.textContent())
      .toContain("This event repeats: changes apply to every occurrence.")
    await dialog.getByRole("button", { name: "Save" }).click()
    await expect.poll(() => dialog.isVisible()).toBe(false)

    const { data } = await admin
      .from("calendar_events")
      .select("start_date, end_date, repeat")
      .eq("id", eventId)
      .single()
    expect(data).toEqual({
      start_date: { day: 3, month: 0, year: 5 },
      end_date: { day: 4, month: 0, year: 5 },
      repeat: { unit: "month", every: 1 }
    })
    await expect.poll(() => spans()).toEqual(["3 / span 2"])
  })

  it("describes the rule and which occurrence this is", async () => {
    await bars().first().click()
    const details = page.locator(".event-popover")

    // Tertio is the 3rd month from the start; the series has no end
    await expect.poll(() => details.textContent()).toContain("Every month · Occurrence 3")
    await expect.poll(() => details.textContent()).toContain("From 3 Tertio 5 to 4 Tertio 5")
    // Both days counted
    expect(await details.textContent()).toContain("During 2 days")
  })

  it("warns that deleting removes every occurrence", async () => {
    const details = page.locator(".event-popover")
    await details.locator("menu button").first().click()
    await page.getByRole("option", { name: "Delete" }).click()

    const confirm = page.getByRole("alertdialog")
    await expect
      .poll(() => confirm.textContent())
      .toContain("This event repeats: every occurrence will be deleted.")
    await page.keyboard.press("Escape")
    await expect.poll(() => confirm.isVisible()).toBe(false)
  })

  it("goes back to the first occurrence", async () => {
    await bars().first().click()
    await page.locator(".event-popover").getByRole("button", { name: "First" }).click()

    await expect.poll(() => subnav(page).viewed.textContent()).toContain("Primo 5")
    await expect.poll(() => spans()).toEqual(["3 / span 2"])
    await bars().first().click()
    await expect.poll(() => page.locator(".event-popover").textContent()).toContain("Occurrence 1")
    await page.keyboard.press("Escape")
  })

  it("creates a repeated event from the form, previewing its dates", async () => {
    await page.getByRole("button", { name: "New event" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.locator("#new-event-title").fill("Council")

    // Starts on "today", 10 Secundo 5: every 2 months, 3 times
    await dialog.getByRole("combobox", { name: "Repeat", exact: true }).click()
    await page.getByRole("option", { name: "month" }).click()
    await dialog.getByLabel("Repeat every").fill("2")
    await expect
      .poll(() => dialog.getByRole("combobox", { name: "Repeat", exact: true }).textContent())
      .toBe("months")
    await dialog.getByRole("combobox", { name: "Repeat ends" }).click()
    await page.getByRole("option", { name: "A number of times" }).click()
    await dialog.getByRole("spinbutton").last().fill("3")

    await expect
      .poll(() => dialog.textContent())
      .toContain("Dates: 10 Secundo 5, 10 Primo 6, 10 Tertio 6")
    expect(await dialog.textContent()).not.toContain("…")

    await dialog.getByRole("button", { name: "Save" }).click()
    await expect.poll(() => dialog.isVisible()).toBe(false)

    await expect
      .poll(async () => (await councilRow())?.repeat)
      .toEqual({ unit: "month", every: 2, until: null, count: 3 })
  })

  it("stops an event repeating from the edit form", async () => {
    await next().click() // Secundo 5
    await page.locator("button.event-button", { hasText: "Council" }).click()
    await page.locator(".event-popover").locator("menu button").first().click()
    await page.getByRole("option", { name: "Edit" }).click()

    const dialog = page.getByRole("dialog", { name: "Edit event" })
    await dialog.getByRole("combobox", { name: "Repeat", exact: true }).click()
    await page.getByRole("option", { name: "Does not repeat" }).click()
    await dialog.getByRole("button", { name: "Save" }).click()
    await expect.poll(() => dialog.isVisible()).toBe(false)

    await expect.poll(async () => (await councilRow())?.repeat).toBeNull()
  })

  it("finds a repeated event once in the search, and jumps to its next occurrence", async () => {
    await page.getByRole("button", { name: "Search" }).first().click()
    const dialog = page.getByRole("dialog")
    await dialog.getByPlaceholder("Search an event").fill("Market")

    // Today is 10 Secundo 5: the Secundo occurrence (3 → 4) is over, the next is in Tertio
    const result = dialog.locator("button.event-callout")
    await expect.poll(() => result.count()).toBe(1)
    await expect.poll(() => result.textContent()).toContain("From 3 Tertio 5 to 4 Tertio 5")
    expect(await result.textContent()).toContain("Every month · Occurrence 3")

    await result.click()
    await expect.poll(() => dialog.isVisible()).toBe(false)
    await expect.poll(() => subnav(page).viewed.textContent()).toContain("Tertio 5")
  })

  it("marks every occurrence's days in the year view", async () => {
    await page.getByRole("button", { name: "Calendar options" }).click()
    await page.getByRole("menuitem", { name: "Display" }).first().hover()
    await page.getByRole("menuitem", { name: "Yearly" }).click()

    // Day buttons with the event dot (after:bg-primary, or after:bg-primary-foreground on the
    // selected day), as "month day"
    const marked = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('button[class*="after:bg-primary"]')].map((b) =>
          [
            b.parentElement?.previousElementSibling?.textContent?.trim(),
            b.textContent?.trim()
          ].join(" ")
        )
      )
    await expect
      .poll(marked)
      // Council, no longer repeating, on 10 Secundo only
      .toEqual([
        "Primo 3",
        "Primo 4",
        "Secundo 3",
        "Secundo 4",
        "Secundo 10",
        "Tertio 3",
        "Tertio 4"
      ])
  })
})

describe("repeated events, in French", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let page: Page
  beforeAll(async () => {
    page = await createPage(undefined, { viewport: { width: 1440, height: 900 } })
    await page.context().addCookies([{ name: "tttools_lang", value: "fr", url: url("/") }])
    await page.goto(url(`/calendars/${await seedCalendarShortId()}`), { waitUntil: "hydration" })
  })
  afterAll(() => page?.close())

  it("describes the seed's monthly event in its details and in the search", async () => {
    // Every month from Jalen (1st month) 3209: Farene (9th) holds occurrence 9
    await page.locator("button.event-button", { hasText: "Évènement récurrent" }).first().click()
    const details = page.locator(".event-popover")
    await expect.poll(() => details.textContent()).toContain("Tous les mois · Occurrence 9")
    await expect.poll(() => details.textContent()).toContain("Première")
    expect(await details.textContent()).toContain("Pendant 2 jours")
    await page.keyboard.press("Escape")

    await page.keyboard.press("Control+Period")
    const dialog = page.getByRole("dialog")
    await dialog.getByPlaceholder(/./).first().fill("récurrent")
    const result = dialog.locator("button.event-callout")
    await expect.poll(() => result.count()).toBe(1)
    // "Today" is 23 Farene: the Farene occurrence (20 → 21) is over, the next is in Dalvene.
    // The seed calendar has weeks, so dates start with their weekday, and eras: years end with
    // the Moons' acronym
    await expect
      .poll(() => result.textContent())
      .toContain("Du Lundi 20 Dalvene 3209 AL au Mardi 21 Dalvene 3209 AL")
    expect(await result.textContent()).toContain("Tous les mois · Occurrence 10")
  })
})
