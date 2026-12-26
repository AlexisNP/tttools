import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, fetch, setup, url } from "@nuxt/test-utils/e2e"
import {
  admin,
  createCalendar,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

/**
 * Descriptions are stored as the GM sends them, and the API and the database accept any HTML.
 * Each payload sets `window.__xss` if it runs.
 */
const DESCRIPTION = [
  "<p>Hello <strong>there</strong></p>",
  `<img src="x" onerror="window.__xss = 'img'">`,
  `<script>window.__xss = 'script'</script>`,
  `<a href="javascript:window.__xss = 'link'">a link</a>`
].join("")

// Regression: descriptions were rendered with v-html as stored
describe("descriptions", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let worldId: number
  let shortId: string

  beforeAll(async () => {
    gm = await createUser("Rich text GM")
    worldId = (await createWorld(gm)).id
    const { error } = await admin
      .from("worlds")
      .update({ description: DESCRIPTION })
      .eq("id", worldId)
    if (error) throw error
    const calendar = await createCalendar(worldId)
    shortId = calendar.short_id
    await createEvent(
      calendar.id,
      "Feast",
      { day: 3, month: 1, year: 5 },
      { description: DESCRIPTION }
    )
  })
  afterAll(() => deleteUser(gm))

  it("are rendered without their scripts on the server", async () => {
    const res = await fetch(`/my/worlds/${worldId}`, {
      headers: { cookie: `${gm.cookie}; tttools_lang=en` }
    })
    // The payload carries the description as stored, as JSON that the browser does not run
    const html = (await res.text()).replace(
      /<script[^>]*id="__NUXT_DATA__"[^>]*>.*?<\/script>/s,
      ""
    )

    expect(html).toContain("<p>Hello <strong>there</strong></p>")
    expect(html).not.toContain("onerror")
    expect(html).not.toContain("window.__xss")
  })

  it("run no script in the world page or the event details", async () => {
    const page = await createPage(undefined, { viewport: { width: 1440, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((c) => ({ ...c, url: url("/") }))
      ])
    const xss = () => page.evaluate(() => (window as { __xss?: string }).__xss)

    await page.goto(url(`/my/worlds/${worldId}`), { waitUntil: "hydration" })
    await page.getByText("Hello there").waitFor()
    expect(await xss()).toBeUndefined()

    await page.goto(url(`/calendars/${shortId}`), { waitUntil: "hydration" })
    await page.locator("button.event-button", { hasText: "Feast" }).first().click()
    const popover = page.locator(".event-popover")
    await popover.getByText("Hello there").waitFor()
    expect(await popover.locator("a").getAttribute("href")).toBe("")
    expect(await xss()).toBeUndefined()
    await page.close()
  })
})
