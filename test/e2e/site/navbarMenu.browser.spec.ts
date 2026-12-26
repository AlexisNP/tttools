import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import { createUser, deleteUser, type TestUser } from "../helpers/supabase"
import { violations } from "../helpers/a11y"

type Page = Awaited<ReturnType<typeof createPage>>

const phone = { width: 375, height: 812 }
const desktop = { width: 1440, height: 900 }

describe("public navbar menu", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let user: TestUser

  beforeAll(async () => {
    user = await createUser("Navbar menu user")
  })
  afterAll(() => deleteUser(user))

  async function load(
    viewport: { width: number; height: number },
    { lang = "en", path = "/", as }: { lang?: "en" | "fr"; path?: string; as?: TestUser } = {}
  ) {
    const page = await createPage(undefined, { viewport })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: lang, url: url("/") },
        ...(as?.cookies ?? []).map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(path), { waitUntil: "hydration" })
    return page
  }

  const button = (page: Page) => page.getByTestId("navbar-menu-button")
  const menu = (page: Page) => page.getByTestId("navbar-menu")
  const language = (page: Page) => page.getByTestId("language-menu")
  const topBar = (page: Page) => page.locator("header > div").first()
  const overflow = (page: Page) =>
    page.evaluate(() => {
      const header = document.querySelector("header")!
      return header.scrollWidth - header.clientWidth
    })

  it("keeps the links in the navbar on a desktop, without a burger", async () => {
    const page = await load(desktop)

    expect(await button(page).isVisible()).toBe(false)
    const links = page.locator("header nav:not([aria-label]) a")
    expect(await links.allTextContents()).toEqual(["Home", "Explore", "About"])
    expect(await topBar(page).getByRole("button", { name: "Log in" }).isVisible()).toBe(true)
    expect(await overflow(page)).toBe(0)
    await page.close()
  })

  it("fits a phone in French when logged in, the links and dashboard in the menu", async () => {
    const page = await load(phone, { lang: "fr", as: user })

    expect(await overflow(page)).toBe(0)
    expect(await page.locator("header nav:not([aria-label])").isVisible()).toBe(false)
    expect(await topBar(page).getByRole("link", { name: "Tableau de bord" }).isVisible()).toBe(
      false
    )
    expect(await page.getByTestId("theme-toggle").isVisible()).toBe(true)
    expect(await language(page).isVisible()).toBe(true)

    await button(page).click()
    await expect.poll(() => menu(page).isVisible()).toBe(true)
    expect(await button(page).getAttribute("aria-expanded")).toBe("true")
    expect(await button(page).getAttribute("aria-label")).toBe("Fermer le menu")
    expect(await menu(page).locator("li a").allTextContents()).toEqual([
      "Accueil",
      "Explorer",
      "À propos"
    ])
    expect(await menu(page).getByRole("link", { name: "Tableau de bord" }).isVisible()).toBe(true)
    await page.close()
  })

  it("fits the narrowest full navbar, in French when logged in", async () => {
    const page = await load({ width: 768, height: 900 }, { lang: "fr", as: user })

    expect(await button(page).isVisible()).toBe(false)
    expect(await topBar(page).getByRole("link", { name: "Tableau de bord" }).isVisible()).toBe(true)
    expect(await overflow(page)).toBe(0)
    await page.close()
  })

  it("changes the language of the page, and keeps it", async () => {
    const page = await load(desktop, { path: "/about" })
    const lang = () => page.locator("html").getAttribute("lang")
    const title = page.getByRole("heading", { level: 1 })
    expect(await lang()).toBe("en")

    await language(page).click()
    await page.getByRole("menuitem", { name: "Français" }).click()

    await expect.poll(lang).toBe("fr")
    await expect.poll(() => title.textContent().then((text) => text?.trim())).toBe("À propos")
    await expect.poll(() => page.locator(".content").textContent()).toContain("Mentions légales")
    await expect.poll(() => page.getByRole("menuitem").count()).toBe(0)

    await page.reload()
    expect(await lang()).toBe("fr")
    await page.close()
  })

  it("closes the language menu alone on Escape, then the menu under it", async () => {
    const page = await load(phone)
    await button(page).click()
    await expect.poll(() => menu(page).isVisible()).toBe(true)
    await language(page).click()
    await expect.poll(() => page.getByRole("menuitem").count()).toBe(2)

    await page.keyboard.press("Escape")
    await expect.poll(() => page.getByRole("menuitem").count()).toBe(0)
    expect(await menu(page).isVisible()).toBe(true)

    await page.keyboard.press("Escape")
    await expect.poll(() => menu(page).isVisible()).toBe(false)
    await page.close()
  })

  it("covers the page under the navbar, down to the bottom of the screen", async () => {
    const page = await load(phone)
    await button(page).click()
    await expect.poll(() => menu(page).isVisible()).toBe(true)

    const header = (await page.locator("header").boundingBox())!
    const panel = (await menu(page).boundingBox())!
    expect(panel.y).toBeCloseTo(header.y + header.height, 0)
    expect(panel.y + panel.height).toBeCloseTo(phone.height, 0)
    expect(panel.width).toBe(phone.width)
    await page.close()
  })

  it("closes on Escape, with the focus back on the burger", async () => {
    const page = await load(phone)
    await button(page).click()
    await expect.poll(() => menu(page).isVisible()).toBe(true)

    await page.keyboard.press("Escape")

    await expect.poll(() => menu(page).isVisible()).toBe(false)
    expect(await button(page).getAttribute("aria-expanded")).toBe("false")
    expect(await page.evaluate(() => document.activeElement?.getAttribute("data-testid"))).toBe(
      "navbar-menu-button"
    )
    await page.close()
  })

  it("closes once a link is followed, on the page it opened", async () => {
    const page = await load(phone)
    await button(page).click()

    await menu(page).getByRole("link", { name: "About" }).click()

    await page.waitForURL(/\/about$/)
    await expect.poll(() => menu(page).isVisible()).toBe(false)
    await button(page).click()
    await expect
      .poll(() => menu(page).getByRole("link", { name: "About" }).getAttribute("aria-current"))
      .toBe("page")
    await page.close()
  })

  it("closes when the screen widens past the phone layout", async () => {
    const page = await load(phone)
    await button(page).click()
    await expect.poll(() => menu(page).isVisible()).toBe(true)

    await page.setViewportSize({ width: 1024, height: 812 })
    await expect.poll(() => button(page).getAttribute("aria-expanded")).toBe("false")
    await page.setViewportSize(phone)

    await expect.poll(() => button(page).isVisible()).toBe(true)
    await expect.poll(() => menu(page).isVisible()).toBe(false)
    await page.close()
  })

  for (const mode of ["light", "dark"] as const) {
    it(`has no accessibility violations with the menu open, in ${mode} mode`, async () => {
      const page = await createPage(undefined, { viewport: phone })
      await page.addInitScript((mode) => localStorage.setItem("nuxt-color-mode", mode), mode)
      await page.context().addCookies([{ name: "tttools_lang", value: "en", url: url("/") }])
      await page.goto(url("/"), { waitUntil: "hydration" })
      await button(page).click()
      await expect.poll(() => menu(page).isVisible()).toBe(true)

      expect(await violations(page, "header")).toEqual([])
      await page.close()
    })
  }
})
