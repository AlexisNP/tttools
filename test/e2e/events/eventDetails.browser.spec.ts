import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  createCalendar,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"
import { subnav } from "../helpers/subnav"

type Page = Awaited<ReturnType<typeof createPage>>

/** The calendar has one details popover, moved onto whichever event is clicked */
describe("event details popover", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let page: Page

  beforeAll(async () => {
    gm = await createUser("Details GM")
    const calendar = await createCalendar((await createWorld(gm)).id)
    await createEvent(calendar.id, "Alpha", { day: 3, month: 1, year: 5 })
    // Far enough from Alpha not to be under its popover
    await createEvent(calendar.id, "Beta", { day: 9, month: 1, year: 5 })
    // More than a desktop row shows: the last ones go in the "N others" list
    for (let i = 1; i <= 10; i++) {
      await createEvent(calendar.id, `Crowd ${i}`, { day: 15, month: 1, year: 5 })
    }

    page = await createPage(undefined, { viewport: { width: 1440, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page.context().addCookies([{ name: "tttools_lang", value: "en", url: url("/") }])
    await page.goto(url(`/calendars/${calendar.short_id}`), { waitUntil: "hydration" })
    await page.waitForLoadState("networkidle")
  })
  afterAll(async () => {
    await deleteUser(gm)
    await page?.close()
  })

  const chip = (title: string) => page.locator("button.event-button", { hasText: title }).first()
  const popover = () => page.locator(".event-popover")

  it("moves from one event to the next, and toggles on the same event", async () => {
    await chip("Alpha").click()
    await expect.poll(() => popover().textContent()).toContain("Alpha")

    await chip("Beta").click()
    await expect.poll(() => popover().textContent()).toContain("Beta")
    expect(await popover().count()).toBe(1)
    expect(await chip("Beta").getAttribute("aria-expanded")).toBe("true")
    expect(await chip("Alpha").getAttribute("aria-expanded")).toBe("false")

    await chip("Beta").click()
    await expect.poll(() => popover().count()).toBe(0)
  })

  it("takes the focus, and gives it back to the event when closed with Escape", async () => {
    await chip("Alpha").click()
    await expect.poll(() => popover().count()).toBe(1)
    await expect.poll(() => popover().evaluate((p) => p === document.activeElement)).toBe(true)

    await page.keyboard.press("Escape")
    await expect.poll(() => popover().count()).toBe(0)
    expect(await chip("Alpha").evaluate((b) => b === document.activeElement)).toBe(true)
  })

  it("closes in place when another month is shown, instead of jumping to the corner", async () => {
    await chip("Alpha").click()
    await expect.poll(() => popover().count()).toBe(1)
    const opened = (await popover().boundingBox())!

    // Every frame until it is gone, the popover's place on screen
    const frames = page.evaluate(
      () =>
        new Promise<{ x: number; y: number }[]>((resolve) => {
          const boxes: { x: number; y: number }[] = []
          const tick = () => {
            const element = document.querySelector(".event-popover")
            if (!element) return resolve(boxes)
            const { x, y } = element.getBoundingClientRect()
            boxes.push({ x, y })
            requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        })
    )
    // The next month button: its events replace Alpha's button
    await subnav(page).next.click()

    const boxes = await frames
    expect(boxes.length).toBeGreaterThan(0)
    // It may shrink as it fades out, but it does not move away
    for (const box of boxes) {
      expect(Math.abs(box.x - opened.x)).toBeLessThan(opened.width / 2)
      expect(Math.abs(box.y - opened.y)).toBeLessThan(opened.height / 2)
    }

    // Back to the events' month for the next tests
    await subnav(page).previous.click()
    await expect.poll(() => chip("Alpha").isVisible()).toBe(true)
  })

  // Regression: on phones, it was 384px wide and ran past the screen's right edge
  it("fits on phones", async () => {
    await page.setViewportSize({ width: 375, height: 800 })
    try {
      for (const title of ["Alpha", "Beta"]) {
        await chip(title).click()
        await expect.poll(() => popover().textContent()).toContain(title)
        const box = (await popover().boundingBox())!
        expect(box.x, title).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width, title).toBeLessThanOrEqual(375)
        await page.keyboard.press("Escape")
        await expect.poll(() => popover().count()).toBe(0)
      }
    } finally {
      await page.setViewportSize({ width: 1440, height: 900 })
    }
  })

  it("opens on an event of the 'N others' list, next to it", async () => {
    await page.getByRole("button", { name: /\d+ others/ }).click()
    const list = page.locator("[role=dialog]:not(.event-popover)")
    const listed = list.locator("button.event-button").last()
    const title = (await listed.textContent())!.trim()

    await listed.click()
    await expect.poll(() => popover().textContent()).toContain(title)

    // Placed by the event in the list, not left at the corner of the page. Once placed: its
    // first frame may be elsewhere, as it opens on the list's left when there is room
    const anchor = (await listed.boundingBox())!
    const distance = async () => {
      const box = (await popover().boundingBox())!
      return Math.abs(box.y + box.height / 2 - (anchor.y + anchor.height / 2))
    }
    await expect.poll(distance).toBeLessThan(400)
    expect((await popover().boundingBox())!.x).toBeGreaterThan(0)

    // Clicking in the details leaves both open
    await popover().locator("header").click()
    expect(await popover().count()).toBe(1)
    expect(await list.isVisible()).toBe(true)

    await page.keyboard.press("Escape")
    await expect.poll(() => popover().count()).toBe(0)
  })
})
