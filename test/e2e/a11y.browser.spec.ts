import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import axe from "axe-core"
import {
  createCalendar,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  seedCalendarShortId,
  type TestUser
} from "./helpers/supabase"
import { showView } from "./helpers/calendarOptions"

type Page = Awaited<ReturnType<typeof createPage>>

/** The rules every page passes: add one once its pages are fixed */
const RULES = [
  "html-has-lang",
  "button-name",
  "link-name",
  "region",
  "landmark-one-main",
  "landmark-unique",
  "landmark-no-duplicate-main",
  "landmark-main-is-top-level",
  "landmark-banner-is-top-level",
  "landmark-complementary-is-top-level",
  "landmark-contentinfo-is-top-level",
  "color-contrast"
]

/** Each width in both colour modes: muted text and dimmed text are lighter in light mode */
const viewports = [
  { width: 1440, height: 900 },
  { width: 375, height: 812 }
].flatMap((size) => (["dark", "light"] as const).map((mode) => ({ ...size, mode })))

/** The rules' violations in `context`, one line per element, readable in a failed test */
async function violations(page: Page, context = "html") {
  // Mid-fade, text is lighter than its colour: contrast is only measured once nothing moves.
  // A Vue transition (the sidebar's user name fading in, once mounted in the browser) only
  // starts its CSS transition a frame after it begins: its classes are waited for too, and
  // the page must stay still for a few frames in a row
  await page.evaluate(() => ((window as unknown as { calmFrames: number }).calmFrames = 0))
  await page.waitForFunction(() => {
    const state = window as unknown as { calmFrames: number }
    const calm =
      document.getAnimations().every((animation) => animation.playState !== "running") &&
      !document.querySelector('[class*="-enter-"], [class*="-leave-"]')
    state.calmFrames = calm ? state.calmFrames + 1 : 0
    return state.calmFrames >= 3
  })
  await page.addScriptTag({ content: axe.source })
  return page.evaluate(
    async ({ context, rules }) => {
      const { axe } = window as unknown as { axe: typeof import("axe-core") }
      const result = await axe.run(context, { runOnly: rules })
      return result.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")}`))
    },
    { context, rules: RULES }
  )
}

describe("accessibility", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let worldId: number
  let calendarId: number
  let shortId: string

  beforeAll(async () => {
    gm = await createUser("A11y GM")
    worldId = (await createWorld(gm)).id
    const calendar = await createCalendar(worldId)
    calendarId = calendar.id
    shortId = calendar.short_id
    await createEvent(calendar.id, "Market day", { day: 3, month: 1, year: 5 })
    // An orphan: the header has its button, and the orphaned events page a card
    await createEvent(
      calendar.id,
      "Lost festival",
      { day: 21, month: -1, year: 5 },
      { removed_months: { startDate: "Quarto" }, orphaned: true }
    )
  })
  afterAll(() => deleteUser(gm))

  async function open(
    { mode, ...viewport }: { width: number; height: number; mode: "dark" | "light" },
    user?: TestUser
  ) {
    const page = await createPage(undefined, { viewport })
    await page.addInitScript((mode) => localStorage.setItem("nuxt-color-mode", mode), mode)
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...(user?.cookies ?? []).map((c) => ({ ...c, url: url("/") }))
      ])
    return page
  }

  describe.each(viewports)("at $width px, in $mode mode", (viewport) => {
    it("passes on the visitors' pages", async () => {
      const page = await open(viewport)

      for (const path of [
        "/",
        "/explore",
        `/calendars/${await seedCalendarShortId()}`,
        "/no-such-page"
      ]) {
        await page.goto(url(path), { waitUntil: "hydration" })
        expect({ path, violations: await violations(page) }).toEqual({ path, violations: [] })
      }
      await page.close()
    })

    it("passes on the GM's pages", async () => {
      const page = await open(viewport, gm)

      for (const path of ["/my/", `/my/worlds/${worldId}`]) {
        await page.goto(url(path), { waitUntil: "hydration" })
        expect({ path, violations: await violations(page) }).toEqual({ path, violations: [] })
      }
      await page.close()
    })

    it("passes on the GM's own calendar page, in the month and year views", async () => {
      const page = await open(viewport, gm)
      await page.goto(url(`/my/calendars/${calendarId}`), { waitUntil: "hydration" })
      await page.getByTestId("day-create-overlay").first().waitFor({ state: "attached" })
      expect(await violations(page)).toEqual([])

      await showView(page, "year")
      await page.getByTestId("year-month").first().waitFor()
      expect(await violations(page)).toEqual([])
      await page.close()
    })

    it("passes on the GM's orphaned events page", async () => {
      const page = await open(viewport, gm)
      await page.goto(url(`/my/calendars/${calendarId}/orphans`), { waitUntil: "hydration" })
      await page.getByTestId("orphans-list").waitFor()
      expect(await violations(page)).toEqual([])
      await page.close()
    })

    it("passes on the GM's calendar, its event details and its event form", async () => {
      const page = await open(viewport, gm)
      await page.goto(url(`/calendars/${shortId}`), { waitUntil: "hydration" })
      // Client-only, and lazy on large screens
      await page.getByTestId("day-create-overlay").first().waitFor({ state: "attached" })
      expect(await violations(page)).toEqual([])

      await page.locator("button.event-button", { hasText: "Market day" }).first().click()
      await page.locator(".event-popover").waitFor()
      expect(await violations(page, ".event-popover")).toEqual([])
      await page.keyboard.press("Escape")

      await page.getByRole("button", { name: "New event" }).click()
      await page.getByRole("dialog").locator(".tiptap").waitFor()
      expect(await violations(page, '[role="dialog"]')).toEqual([])
      await page.close()
    })
  })
})
