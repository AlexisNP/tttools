import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { $fetch, createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  createCalendar,
  createEvent,
  createShowcaseCalendar,
  createUser,
  createWorld,
  deleteUser,
  today,
  type TestUser
} from "../helpers/supabase"
import { subnav } from "../helpers/subnav"

/**
 * The calendar is server-rendered (date heading, day numbers, events) and must hydrate
 * without mismatches at every width: nothing in it may depend on JS breakpoints or on
 * element measurements before mount.
 */

const viewports = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 }
}

/** Loads `path` and returns the hydration messages logged by Vue, and the page */
async function load(
  path: string,
  viewport: { width: number; height: number },
  { user, lang = "en" }: { user?: TestUser; lang?: string } = {}
) {
  const page = await createPage(undefined, { viewport })
  await page
    .context()
    .addCookies([
      { name: "tttools_lang", value: lang, url: url("/") },
      ...(user?.cookies.map((c) => ({ ...c, url: url("/") })) ?? [])
    ])
  const hydrationMessages: string[] = []
  page.on("console", (message) => {
    if (/hydrat/i.test(message.text())) hydrationMessages.push(message.text())
  })
  await page.goto(url(path), { waitUntil: "hydration" })
  // Lazy components and post-mount measurements (event lists trimmed to fit the tiles)
  await page.waitForLoadState("networkidle")
  return { page, hydrationMessages }
}

/** Body markup of the server render, before any client code runs */
async function serverMarkup(path: string, cookie = "tttools_lang=en") {
  const html = await $fetch<string>(path, { headers: { cookie } })
  return html.split('id="__nuxt"')[1]!.split("<script")[0]!
}

describe("calendar server render and hydration, as a visitor", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let path: string
  beforeAll(async () => {
    gm = await createUser("Showcase GM")
    path = `/calendars/${(await createShowcaseCalendar(gm)).short_id}`
  })
  afterAll(() => deleteUser(gm))

  it("server-renders the viewed month, the date heading and the day numbers", async () => {
    const markup = await serverMarkup(path)

    expect(markup).toContain("Istren 3209")
    expect(markup).toMatch(/<h1[^>]*>[\s\S]*?\d+ Istren 3209/)
    // The calendar has weeks: today, 23 Istren 3209, is a Glima. And eras: its year shows in
    // the Harbours' count
    expect(markup).toMatch(/<h1[^>]*>[\s\S]*?Glima 23 Istren 3209 AH/)
    // Day numbers, previously client-only
    expect(markup).toMatch(/rounded-full[^>]*>\s*1\s*<\/span>/)
  })

  it("server-renders the occurrence of a repeated event falling in the month", async () => {
    // The monthly event starts in Auren 3209: it is in Istren only as an occurrence
    expect(await serverMarkup(path)).toContain("Évènement récurrent")
  })

  it("server-renders in French when the cookie asks for it", async () => {
    const markup = await serverMarkup(path, "tttools_lang=fr")
    expect(markup).toMatch(/<h1[^>]*>[\s\S]*?\d+ Istren 3209/)
  })

  for (const [name, viewport] of Object.entries(viewports)) {
    it(`hydrates without mismatches on ${name}`, async () => {
      const { page, hydrationMessages } = await load(path, viewport)
      expect(hydrationMessages).toEqual([])
      await page.close()
    })
  }

  it("hydrates without mismatches in French", async () => {
    const { page, hydrationMessages } = await load(path, viewports.desktop, { lang: "fr" })
    expect(hydrationMessages).toEqual([])
    await page.close()
  })
})

describe("calendar server render and hydration, as the GM", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let calendar: { id: number; short_id: string }
  // 10: more than a desktop row fits (about 7 lanes of 24 px)
  const titles = Array.from({ length: 10 }, (_, i) => `Crowded day event ${i + 1}`)

  beforeAll(async () => {
    gm = await createUser("Hydration GM")
    calendar = await createCalendar((await createWorld(gm)).id)
    // More events on one day than a tile can show: the server renders them all (clipped),
    // and the client trims the list to what fits once the tile is measured
    for (const title of titles) await createEvent(calendar.id, title, today)
    // Started in Primo: on screen only as one of its occurrences
    await createEvent(
      calendar.id,
      "Weekly patrol",
      { day: 1, month: 0, year: 5 },
      {
        repeat: { unit: "day", every: 7 }
      }
    )
  })
  afterAll(() => deleteUser(gm))

  // The public page and the dashboard page render the same calendar
  const pages = {
    "public page": () => `/calendars/${calendar.short_id}`,
    "dashboard page": () => `/my/calendars/${calendar.id}`
  }

  for (const [pageName, path] of Object.entries(pages)) {
    it(`server-renders every event of the day on the ${pageName}`, async () => {
      const markup = await serverMarkup(path(), ["tttools_lang=en", gm.cookie].join("; "))

      for (const title of titles) expect(markup).toContain(title)
      expect(markup).toContain("Weekly patrol")
    })

    it(`opens the ${pageName} on the date its URL gives, and keeps the view through a reload`, async () => {
      // Tertio 7: the server renders it, and the browser keeps it
      const linked = `${path()}?day=5&month=2&year=7`
      expect(await serverMarkup(linked, ["tttools_lang=en", gm.cookie].join("; "))).toContain(
        "Tertio 7"
      )
      const { page, hydrationMessages } = await load(linked, viewports.desktop, { user: gm })
      expect(hydrationMessages).toEqual([])
      const { viewed, next } = subnav(page)
      expect(await viewed.textContent()).toContain("Tertio 7")
      // The linked day is selected, by the server already
      expect(await page.locator("h1").first().textContent()).toContain("5 Tertio 7")

      await next.click()
      await expect.poll(() => viewed.textContent()).toContain("Primo 8")
      expect(new URL(page.url()).search).toBe("?day=5&month=0&year=8")
      await page.reload({ waitUntil: "networkidle" })
      await expect.poll(() => viewed.textContent()).toContain("Primo 8")
      await page.close()
    })

    it(`opens the ${pageName} on today for a URL without a date, leaving the URL alone`, async () => {
      const { page } = await load(path(), viewports.desktop, { user: gm })
      expect(await subnav(page).viewed.textContent()).toContain("Secundo 5")
      expect(new URL(page.url()).search).toBe("")
      await page.close()
    })

    for (const [name, viewport] of Object.entries(viewports)) {
      it(`hydrates the ${pageName} without mismatches on ${name}, then trims the crowded day`, async () => {
        const { page, hydrationMessages } = await load(path(), viewport, { user: gm })
        expect(hydrationMessages).toEqual([])

        // GM-only controls are rendered (by the server, then hydrated)
        await expect
          .poll(() => page.getByRole("button", { name: "New event" }).count())
          .toBeGreaterThan(0)

        // Not every event fits in the tile: the rest are behind an "N others" button
        await expect.poll(() => page.getByText(/^\d+ others?$/).count()).toBeGreaterThan(0)
        await page.close()
      })
    }
  }
})
