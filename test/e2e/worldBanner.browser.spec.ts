import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import type { Page } from "playwright-core"
import {
  bannerFiles,
  createUser,
  createWorld,
  deleteUser,
  removeBannerFiles,
  type TestUser
} from "./helpers/supabase"

/**
 * A world's banner, from the edit dialog to the card and the page: the browser shrinks the
 * picked image, the API stores it, both places show it, and removing it deletes the file.
 */
describe("world banner", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let world: { id: number; name: string }

  beforeAll(async () => {
    gm = await createUser("Banner GM")
    world = await createWorld(gm)
  })
  afterAll(async () => {
    // Deleting the user cascades the world, not its files
    await removeBannerFiles(world.id)
    await deleteUser(gm)
  })

  async function open(path: string, viewport = { width: 1440, height: 900 }) {
    const page = await createPage(undefined, { viewport })
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(path), { waitUntil: "hydration" })
    await page.waitForLoadState("networkidle")
    return page
  }

  /** A PNG wider than banners are kept (2400 × 800), drawn by the browser */
  const drawPng = (page: Page) =>
    page.evaluate(() => {
      const canvas = document.createElement("canvas")
      canvas.width = 2400
      canvas.height = 800
      const context = canvas.getContext("2d")!
      const gradient = context.createLinearGradient(0, 0, 2400, 800)
      gradient.addColorStop(0, "#7c3aed")
      gradient.addColorStop(1, "#f59e0b")
      context.fillStyle = gradient
      context.fillRect(0, 0, 2400, 800)
      return canvas.toDataURL("image/png").split(",")[1]!
    })

  /** The banner's image, once faded in: its opacity no longer 0 */
  async function expectShownBanner(page: Page) {
    const img = page.getByTestId("world-banner").locator("img")
    await expect.poll(() => img.count()).toBe(1)
    expect(await img.getAttribute("src")).toContain(`/world-banners/${world.id}/`)
    await expect
      .poll(() => img.evaluate((el) => Number(getComputedStyle(el).opacity)))
      .toBeGreaterThan(0)
  }

  it("sets a banner from the card, and shows it on the card and the world page", async () => {
    const page = await open("/my")
    const png = Buffer.from(await drawPng(page), "base64")

    // The card's edit button only shows on hover or focus (it has no label: the first of its two
    // buttons). Focused through the card's link: hovering it timed out, the card never "stable"
    const card = page.locator("li", { has: page.getByRole("heading", { name: world.name }) })
    await card.locator("a").focus()
    await card.getByRole("button").first().click()

    await page.getByTestId("world-tab-appearance").click()
    await page
      .getByTestId("world-banner-file")
      .setInputFiles({ name: "banner.png", mimeType: "image/png", buffer: png })
    await expect.poll(() => page.getByTestId("world-banner-preview").count()).toBe(1)
    await page.getByRole("button", { name: "Save" }).click()

    // Shrunk and re-encoded by the browser before it was sent
    await expect.poll(() => bannerFiles(world.id)).toHaveLength(1)
    expect((await bannerFiles(world.id))[0]).toMatch(/^[0-9a-f-]{36}\.webp$/)

    await expectShownBanner(page)
    await page.close()

    const worldPage = await open(`/my/worlds/${world.id}`)
    await expectShownBanner(worldPage)
    await worldPage.close()
  })

  it("removes the banner from the world page", async () => {
    const page = await open(`/my/worlds/${world.id}`, { width: 375, height: 800 })
    await expectShownBanner(page)

    // The edit button next to the world's name
    await page.getByRole("heading", { level: 1 }).locator("xpath=../..").getByRole("button").click()
    await page.getByTestId("world-tab-appearance").click()
    await page.getByRole("button", { name: "Remove the banner" }).click()
    await page.getByRole("button", { name: "Save" }).click()

    await expect.poll(() => page.getByTestId("world-banner").count()).toBe(0)
    await expect.poll(() => bannerFiles(world.id)).toEqual([])
    await page.close()
  })
})
