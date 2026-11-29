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
} from "./helpers/supabase"

type Page = Awaited<ReturnType<typeof createPage>>

describe("repeated events, in the month view", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let page: Page
  let eventId: number

  beforeAll(async () => {
    gm = await createUser("Repeat GM")
    // "today" is 10 Secundo 5; months are Primo (30), Secundo (28), Tertio (31)
    const calendar = await createCalendar((await createWorld(gm)).id)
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
  const next = () =>
    page.locator("header div.w-40").locator("xpath=following-sibling::div//button").nth(2)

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

  it("marks every occurrence's days in the year view", async () => {
    await page.getByRole("button", { name: "Calendar options" }).click()
    await page.getByRole("menuitem", { name: "Display" }).first().hover()
    await page.getByRole("menuitem", { name: "Yearly" }).click()

    // Day buttons with the event dot, as "month day"
    const marked = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("button.after\\:bg-primary")].map((b) =>
          [
            b.parentElement?.previousElementSibling?.textContent?.trim(),
            b.textContent?.trim()
          ].join(" ")
        )
      )
    await expect
      .poll(marked)
      .toEqual(["Primo 3", "Primo 4", "Secundo 3", "Secundo 4", "Tertio 3", "Tertio 4"])
  })
})
