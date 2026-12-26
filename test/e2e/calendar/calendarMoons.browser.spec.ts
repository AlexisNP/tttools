import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import { openBlankCalendarForm } from "../helpers/calendarForm"
import {
  admin,
  createCalendar,
  createUser,
  createWorld,
  deleteUser,
  uid,
  type TestUser
} from "../helpers/supabase"
import { subnav } from "../helpers/subnav"

type Page = Awaited<ReturnType<typeof createPage>>

/**
 * Moons, in a browser: drawn in their phase under each day number of the month view, private
 * ones for the GM only, and edited in the calendar forms. Each calendar has Semetos (10 days,
 * rounded down) and the hidden Nox (8 days, rounded to the nearest). Day 1 of Secundo 5 is day
 * 475 since 1 Primo 0: Semetos is 5 days into its cycle (full moon), Nox 3 (waxing gibbous).
 */
describe("moons", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let worldId: number

  beforeAll(async () => {
    gm = await createUser("Moons GM")
    worldId = (await createWorld(gm)).id
  })
  afterAll(() => deleteUser(gm))

  async function createMoonsCalendar() {
    const calendar = await createCalendar(worldId, "published", { name: `Calendrier ${uid()}` })
    // Bulk inserts give missing columns null rather than their default: every row has them all
    const { error } = await admin.from("calendar_moons").insert([
      {
        name: "Semetos",
        cycle: 10,
        rounding: "floor",
        color: "#fefce8",
        shadow_color: "#334155",
        hidden: false,
        calendar_id: calendar.id
      },
      {
        name: "Nox",
        cycle: 8,
        rounding: "round",
        color: "#fecaca",
        shadow_color: "#7f1d1d",
        hidden: true,
        calendar_id: calendar.id
      }
    ])
    if (error) throw error
    return calendar
  }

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

  /** The tile of day `day` in the viewed month */
  const tile = (page: Page, day: number) =>
    page.locator(".tile", {
      has: page.locator("button > span:first-child", { hasText: new RegExp(`^${day}$`) })
    })
  /** Each moon of the day as "tooltip (phase index)" */
  const moonsOf = (page: Page, day: number) =>
    tile(page, day)
      .getByTestId("moons")
      .getByTestId("moon-phase")
      .evaluateAll((moons) =>
        moons.map(
          (moon) =>
            `${moon.getAttribute("data-label")} (${moon.querySelector('[data-testid="moon"]')!.getAttribute("data-phase")})`
        )
      )
  const storedMoons = async (calendarId: number) =>
    (
      await admin
        .from("calendar_moons")
        .select("name, cycle, shift, rounding, color, shadow_color, hidden")
        .eq("calendar_id", calendarId)
        .order("id")
    ).data!

  it("draws the public moons under each day number, and follows the viewed month", async () => {
    const calendar = await createMoonsCalendar()
    const page = await openPage(`/calendars/${calendar.short_id}`)
    const { viewed, next } = subnav(page)
    await expect.poll(() => viewed.textContent()).toBe("Secundo 5")

    await expect.poll(() => moonsOf(page, 1)).toEqual(["Semetos: full moon (4)"])
    expect(await moonsOf(page, 6)).toEqual(["Semetos: new moon (0)"])
    expect(await page.getByTestId("moons").count()).toBe(28)
    // Not even in the page's data: the database keeps private moons from visitors
    expect(await page.content()).not.toContain("Nox")

    // 1 Tertio 5 is day 503: Semetos is 3 days in, 2.4 rounded down to the first quarter
    await next.click()
    await expect.poll(() => viewed.textContent()).toBe("Tertio 5")
    await expect.poll(() => moonsOf(page, 1)).toEqual(["Semetos: first quarter (2)"])
    expect(await page.getByTestId("moons").count()).toBe(31)
    await page.close()
  })

  it("names the moon under the mouse, and follows it from one to the next", async () => {
    const calendar = await createMoonsCalendar()
    const page = await openPage(`/calendars/${calendar.short_id}`, { asGm: true })
    const tooltip = page.getByTestId("moon-tooltip").first()
    const moons = tile(page, 17).getByTestId("moon-phase")
    await expect.poll(() => moons.count()).toBe(2)

    for (const index of [0, 1]) {
      const moon = moons.nth(index)
      await moon.hover()
      await expect.poll(() => tooltip.textContent()).toBe(await moon.getAttribute("data-label"))
      await expect
        .poll(async () => {
          const [text, target] = [await tooltip.boundingBox(), await moon.boundingBox()]
          return Math.abs(text!.x + text!.width / 2 - (target!.x + target!.width / 2))
        })
        .toBeLessThan(3)
    }

    await page.mouse.move(5, 5)
    await expect.poll(() => page.getByTestId("moon-tooltip").count()).toBe(0)
    await page.close()
  })

  it("shows the GM the private moons too, dashed", async () => {
    const calendar = await createMoonsCalendar()
    const page = await openPage(`/calendars/${calendar.short_id}`, { asGm: true })

    await expect
      .poll(() => moonsOf(page, 1))
      .toEqual(["Semetos: full moon (4)", "Nox (private): waxing gibbous (3)"])
    expect(await moonsOf(page, 6)).toEqual(["Semetos: new moon (0)", "Nox (private): new moon (0)"])

    const [semetos, nox] = await tile(page, 1).getByTestId("moon").all()
    expect(await semetos!.locator("circle[stroke-dasharray]").count()).toBe(0)
    expect(await nox!.locator("circle[stroke-dasharray]").count()).toBe(1)
    expect(await nox!.getByTestId("moon-lit").getAttribute("fill")).toBe("#fecaca")
    await page.close()
  })

  it("fits the moons in the days on phones, and edits them without overflowing", async () => {
    const calendar = await createMoonsCalendar()
    const page = await openPage(`/calendars/${calendar.short_id}`, { width: 375, asGm: true })
    await expect.poll(() => tile(page, 1).getByTestId("moon").count()).toBe(2)

    const fits = await tile(page, 1).evaluate((day) => {
      const row = day.querySelector('[data-testid="moons"]')!.getBoundingClientRect()
      const box = day.getBoundingClientRect()
      return row.left >= box.left && row.right <= box.right && row.width > 0
    })
    expect(fits).toBe(true)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
      )
    ).toBe(true)

    await page.getByRole("button", { name: "Calendar options" }).click()
    await page.getByTestId("options-edit-calendar").click()
    const dialog = page.getByRole("alertdialog")
    await dialog.getByRole("tab", { name: "Moons" }).click()
    await dialog.getByTestId("moon-toggle").first().click()
    await expect.poll(() => dialog.getByTestId("moon-preview").count()).toBe(1)
    expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true
    )
    await page.close()
  })

  it("adds, edits and deletes moons in the edit dialog", async () => {
    const calendar = await createMoonsCalendar()
    const page = await openPage(`/calendars/${calendar.short_id}`, { asGm: true })

    await page.getByTestId("edit-calendar").click()
    const dialog = page.getByRole("alertdialog")
    await dialog.getByRole("tab", { name: "Moons" }).click()
    const names = () =>
      dialog
        .getByTestId("moon-name")
        .evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value))
    expect(await names()).toEqual(["Semetos", "Nox"])

    await dialog.getByTestId("new-moon-name").fill("Ilia")
    await dialog.getByTestId("new-moon-name").press("Enter")
    expect(await names()).toEqual(["Semetos", "Nox", "Ilia"])

    // The new moon is open, with a preview starting today
    const ilia = dialog.getByTestId("moon-item").nth(2)
    await ilia.getByTestId("moon-cycle").fill("29.53")
    await ilia.getByTestId("moon-shift").fill("-7")
    await ilia.getByTestId("moon-rounding").click()
    await page.getByRole("option", { name: "Round up (3.2 becomes 4)" }).click()
    await ilia.getByTestId("moon-color").getByTestId("hex-color").click()
    await page.getByTestId("hex-color-field").fill("#C0FFEE")
    await page.getByTestId("hex-color-field").press("Enter")
    await page.keyboard.press("Escape")
    await expect.poll(() => page.getByTestId("hex-color-picker").count()).toBe(0)
    expect(await dialog.isVisible()).toBe(true)
    await expect
      .poll(() => ilia.getByTestId("moon-color").getByTestId("hex-color").textContent())
      .toContain("#c0ffee")
    await ilia.getByTestId("moon-hidden").click()
    expect(await ilia.getByTestId("moon-preview-phase").first().textContent()).toContain(
      "10 Secundo 5"
    )
    expect(await ilia.getByTestId("moon-next-full").textContent()).toMatch(/^Next full moon: /)

    await dialog.getByRole("button", { name: "Remove Nox" }).click()
    expect(await names()).toEqual(["Semetos", "Ilia"])

    await dialog.getByRole("button", { name: "Save" }).click()
    await expect.poll(() => dialog.isVisible()).toBe(false)

    expect(await storedMoons(calendar.id)).toEqual([
      {
        name: "Semetos",
        cycle: 10,
        shift: 0,
        rounding: "floor",
        color: "#fefce8",
        shadow_color: "#334155",
        hidden: false
      },
      {
        name: "Ilia",
        cycle: 29.53,
        shift: -7,
        rounding: "ceil",
        color: "#c0ffee",
        shadow_color: expect.stringMatching(/^#[0-9a-f]{6}$/),
        hidden: true
      }
    ])

    // The page shows the saved moons without a reload. Ilia on day 475 is 25.05 days in: 6.79
    // rounded up to the waning crescent
    await expect
      .poll(() => moonsOf(page, 1))
      .toEqual(["Semetos: full moon (4)", "Ilia (private): waning crescent (7)"])
    await page.close()
  })

  it("creates a calendar with moons", async () => {
    const name = `Calendrier ${uid()}`
    const page = await openPage(`/my/worlds/${worldId}`, { asGm: true })
    await openBlankCalendarForm(page)
    const dialog = page.getByRole("alertdialog")
    await dialog.locator("#new-calendar-name").fill(name)

    await dialog.getByRole("tab", { name: "Months" }).click()
    await dialog.locator("#new-month-name").fill("Primo")
    await dialog.locator("#new-month-days").fill("30")
    await dialog
      .locator("#new-month-days")
      .locator("xpath=../following-sibling::div//button")
      .first()
      .click()

    await dialog.getByRole("tab", { name: "Moons" }).click()
    await dialog.getByTestId("new-moon-name").fill("Semetos")
    await dialog.getByTestId("add-moon").click()
    await dialog.getByTestId("moon-cycle").fill("12.5")

    await dialog.getByRole("button", { name: "Save" }).click()
    await expect.poll(() => dialog.isVisible()).toBe(false)

    const { data: created } = await admin.from("calendars").select("id").eq("name", name).single()
    expect(await storedMoons(created!.id)).toEqual([
      {
        name: "Semetos",
        cycle: 12.5,
        shift: 0,
        rounding: "round",
        color: "#fefce8",
        shadow_color: "#334155",
        hidden: false
      }
    ])
    await page.close()
  })
})
