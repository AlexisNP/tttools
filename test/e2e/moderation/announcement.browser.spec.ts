import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { $fetch, createPage, fetch, setup, url } from "@nuxt/test-utils/e2e"
import { violations } from "../helpers/a11y"
import {
  createUser,
  deleteUser,
  restoreAnnouncement,
  takeAnnouncement,
  type StoredAnnouncement,
  type TestUser
} from "../helpers/supabase"

type Page = Awaited<ReturnType<typeof createPage>>

const DESKTOP = { width: 1440, height: 900 }
const PHONE = { width: 375, height: 812 }

describe("announcement", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let before: StoredAnnouncement | null
  let announcer: TestUser
  let moderator: TestUser
  const pages: Page[] = []

  async function open(
    path: string,
    {
      user,
      lang = "en",
      viewport = DESKTOP
    }: { user?: TestUser; lang?: string; viewport?: typeof PHONE } = {}
  ) {
    const page = await createPage(undefined, { viewport })
    pages.push(page)
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: lang, url: url("/") },
        ...(user?.cookies ?? []).map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(path), { waitUntil: "hydration" })
    return page
  }

  const show = (textFr: string, textEn: string) =>
    restoreAnnouncement({
      text_fr: `<p>${textFr}</p>`,
      text_en: `<p>${textEn}</p>`,
      published_at: new Date().toISOString(),
      ends_at: null
    })

  const strip = (page: Page) => page.getByTestId("announcement")
  const stripText = (page: Page) => page.getByTestId("announcement-text")

  async function serverMarkup(cookie: string) {
    const html = await $fetch<string>("/", { headers: { cookie } })
    return html.split('id="__nuxt"')[1]!.split("<script")[0]!
  }

  const pageCookies = async (page: Page) =>
    (await page.context().cookies()).map(({ name, value }) => `${name}=${value}`).join("; ")

  beforeAll(async () => {
    before = await takeAnnouncement()
    ;[announcer, moderator] = await Promise.all([
      createUser("Announcer", "admin"),
      createUser("Announcement moderator", "moderator")
    ])
  })

  afterAll(async () => {
    await Promise.all(pages.map((page) => page.close()))
    await restoreAnnouncement(before)
    await Promise.all([announcer, moderator].map(deleteUser))
  })

  it("is published by an admin, with a link, then removed", async () => {
    const page = await open("/admin", { user: announcer })
    await page.getByTestId("moderation-section-announcement").click()
    await page.getByTestId("announcement-none").waitFor()

    const text = (field: string) => page.getByTestId(`announcement-${field}`).getByRole("textbox")
    await text("textFr").click()
    await page.keyboard.type("Nouvelle version à 18 h.", { delay: 20 })
    await text("textEn").click()
    await page.keyboard.type("New release at 6 pm. ", { delay: 20 })

    await page.getByTestId("announcement-textEn").getByRole("button", { name: "Link" }).click()
    const popover = page.getByTestId("editor-link")
    await popover.waitFor()
    const box = (await popover.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(DESKTOP.width)
    expect(box.y + box.height).toBeLessThanOrEqual(DESKTOP.height)
    await page.getByTestId("editor-link-address").fill("/rules")
    await page.getByTestId("editor-link-save").click()
    await popover.waitFor({ state: "detached" })

    await page.getByTestId("announcement-publish").click()
    await page.getByTestId("announcement-current").waitFor()
    expect(await stripText(page).innerText()).toBe("New release at 6 pm. /rules")
    expect(await violations(page)).toEqual([])

    expect(await serverMarkup("tttools_lang=en")).toContain("New release at 6 pm.")
    expect(await serverMarkup("tttools_lang=fr")).toContain("Nouvelle version à 18 h.")

    await page.getByTestId("announcement-remove").click()
    await page.getByTestId("announcement-none").waitFor()
    expect(await strip(page).count()).toBe(0)
    expect(await serverMarkup("tttools_lang=en")).not.toContain("New release at 6 pm.")
  })

  it("leads visitors to the page it links to", async () => {
    await show("À lire", 'The rules changed. <a href="/rules">Read them</a>')
    const page = await open("/")
    expect(await violations(page)).toEqual([])

    await stripText(page).getByRole("link", { name: "Read them" }).click()
    await page.waitForURL(url("/rules"))
    await strip(page).waitFor()
  })

  it("stays closed for the visitor who closed it, until a new one", async () => {
    await show("Première annonce", "First announcement")
    const page = await open("/")
    await page.getByTestId("announcement-close").click()
    await strip(page).waitFor({ state: "detached" })
    expect(await serverMarkup(await pageCookies(page))).not.toContain("First announcement")

    await show("Seconde annonce", "Second announcement")
    expect(await serverMarkup(await pageCookies(page))).toContain("Second announcement")
    await page.goto(url("/explore"), { waitUntil: "hydration" })
    expect(await stripText(page).innerText()).toBe("Second announcement")
  })

  it("reaches a page already open when the visitor comes back to it", async () => {
    await takeAnnouncement()
    const page = await open("/")
    expect(await strip(page).count()).toBe(0)

    await show("Coupure à 18 h", "Down at 6 pm")
    for (const state of ["hidden", "visible"]) {
      await page.evaluate((state) => {
        Object.defineProperty(document, "visibilityState", { value: state, configurable: true })
        document.dispatchEvent(new Event("visibilitychange"))
      }, state)
    }
    await strip(page).waitFor()
    expect(await stripText(page).innerText()).toBe("Down at 6 pm")
  })

  it("leaves the rest of the window to the page on a phone, menu open too", async () => {
    await show(
      "Nouvelle version ce soir à 18 h. Le site sera coupé quelques minutes. Enregistrez vos calendriers avant, vos données ne changent pas.",
      "Hello"
    )
    const page = await open("/", { lang: "fr", viewport: PHONE })
    const { height } = (await strip(page).boundingBox())!
    expect(height).toBeGreaterThan(60)

    const layout = (await page.locator(".wrapper").first().boundingBox())!
    expect(layout.y).toBeCloseTo(height, 0)
    expect(layout.y + layout.height).toBeCloseTo(PHONE.height, 0)
    expect(
      await page.evaluate(() => [
        document.documentElement.scrollHeight - innerHeight,
        document.documentElement.scrollWidth - innerWidth
      ])
    ).toEqual([0, 0])

    await page.getByTestId("navbar-menu-button").click()
    await expect
      .poll(async () => {
        const menu = await page.getByTestId("navbar-menu").boundingBox()
        return menu && Math.round(menu.y + menu.height)
      })
      .toBe(PHONE.height)
    expect(await violations(page)).toEqual([])
  })

  it("keeps its page from moderators", async () => {
    const page = await open("/admin", { user: moderator })
    await page.getByTestId("moderation-section-history").waitFor()
    expect(await page.getByTestId("moderation-section-announcement").count()).toBe(0)
    expect(await page.getByTestId("moderation-sidebar-announcement").count()).toBe(0)

    const { status } = await fetch("/admin/announcement", {
      headers: { cookie: moderator.cookies.map(({ name, value }) => `${name}=${value}`).join("; ") }
    })
    expect(status).toBe(404)
  })
})
