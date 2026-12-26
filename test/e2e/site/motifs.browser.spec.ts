import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import { violations } from "../helpers/a11y"
import {
  admin,
  createCalendar,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

describe("almanac drawings", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let pines: { id: number; name: string }
  let picked: { id: number; name: string }
  let calendar: { id: number; name: string }

  beforeAll(async () => {
    gm = await createUser("Motifs GM")
    pines = await createWorld(gm)
    picked = await createWorld(gm)
    calendar = await createCalendar(picked.id)
    await createCalendar(pines.id)
    const { error } = await admin
      .from("calendars")
      .update({ list_on_explore: true, review_status: "approved" })
      .eq("id", calendar.id)
    if (error) throw error
  })
  afterAll(() => deleteUser(gm))

  async function open(path: string, width = 1440, colorScheme: "light" | "dark" = "light") {
    const page = await createPage(undefined, { viewport: { width, height: 900 }, colorScheme })
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((c) => ({ ...c, url: url("/") }))
      ])
    const response = await page.goto(url(path), { waitUntil: "networkidle" })
    return { page, status: response?.status() }
  }

  it("draws the landscape its GM picks on the world's card, and on Explore", async () => {
    const { page } = await open("/my")
    const card = page.locator("li", { has: page.getByRole("heading", { name: picked.name }) })
    const scene = () => card.locator("[data-scene]").getAttribute("data-scene")
    expect(await scene()).toBe("pines")

    await card.locator("a").focus()
    await card.getByTestId("world-card-edit").click()
    await page.getByTestId("world-tab-appearance").click()
    await page.getByText("Tide", { exact: true }).click()
    expect(await page.getByTestId("world-scene-tide").getAttribute("aria-checked")).toBe("true")
    await page.getByRole("button", { name: "Save" }).click()
    await expect.poll(scene).toBe("tide")

    await page.reload({ waitUntil: "networkidle" })
    expect(await scene()).toBe("tide")
    await page.close()

    const { page: explore } = await open("/explore")
    const listed = explore.locator("li", {
      has: explore.getByRole("heading", { name: calendar.name })
    })
    await expect.poll(() => listed.locator("[data-scene]").getAttribute("data-scene")).toBe("tide")
    await explore.close()
  })

  it("has the header of its landscape on a world's page", async () => {
    const { page } = await open(`/my/worlds/${pines.id}`)
    const band = page.getByTestId("scene-band-pines")
    expect(await band.getByRole("heading", { level: 1 }).textContent()).toContain(pines.name)
    await expect
      .poll(() => band.getByTestId("world-meta").textContent())
      .toBe("Published, 0 available event")
    await page.close()

    const { page: other } = await open(`/my/worlds/${picked.id}`)
    const tide = other.getByTestId("scene-band-tide")
    expect(await tide.getByRole("heading", { level: 1 }).textContent()).toContain(picked.name)
    expect(await other.getByTestId("scene-band-pines").count()).toBe(0)
    await other.close()
  })

  it("answers 404 on an unknown page, with the pattern and the way home", async () => {
    const { page, status } = await open("/nowhere")

    expect(status).toBe(404)
    const pattern = page.getByTestId("scene-pattern")
    expect(await pattern.getByRole("heading", { level: 1 }).textContent()).toContain(
      "Page not found"
    )
    const mask = await pattern.evaluate((el) => getComputedStyle(el, "::after").maskImage)
    const file = mask.match(/url\("(.+)"\)/)![1]!
    expect((await page.request.get(file)).status()).toBe(200)
    await pattern.getByRole("link").click()
    await page.waitForURL(url("/"))
    await page.close()
  })

  it.each([
    ["light", 1440],
    ["dark", 1440],
    ["light", 375],
    ["dark", 375]
  ] as const)(
    "has accessible pages that fit, in %s at %ipx",
    async (mode, width) => {
      const paths = [
        "/explore",
        "/my",
        `/my/worlds/${pines.id}`,
        `/my/worlds/${picked.id}`,
        "/my/worlds/999999999",
        `/users/${gm.id}`,
        "/users/00000000-0000-4000-8000-000000000000",
        "/nowhere"
      ]
      const found = await Promise.all(
        paths.map(async (path) => {
          const { page } = await open(path, width, mode)
          const result = {
            path,
            titles: await page.locator("h1").count(),
            overflow: await page.evaluate(
              () => document.documentElement.scrollWidth - window.innerWidth
            ),
            violations: await violations(page)
          }
          await page.close()
          return result
        })
      )
      expect(found).toEqual(paths.map((path) => ({ path, titles: 1, overflow: 0, violations: [] })))
    },
    60_000
  )
})
