import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  admin,
  createCalendar,
  createUser,
  createWorld,
  deleteUser,
  uid,
  type TestUser
} from "../helpers/supabase"

type Page = Awaited<ReturnType<typeof createPage>>

describe("public profiles", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  describe.each([
    { width: 1440, height: 900 },
    { width: 375, height: 812 }
  ])("at $width px", (viewport) => {
    const firstName = `Tarn ${uid()}`
    const secondName = `Wren ${uid()}`

    let author: TestUser
    let reporter: TestUser
    let moderator: TestUser
    let calendar: { id: number; short_id: string; name: string }
    const pages: Page[] = []

    async function open(path: string, user?: TestUser) {
      const page = await createPage(undefined, { viewport })
      pages.push(page)
      page.setDefaultTimeout(10_000)
      await page
        .context()
        .addCookies([
          { name: "tttools_lang", value: "en", url: url("/") },
          ...(user?.cookies ?? []).map((c) => ({ ...c, url: url("/") }))
        ])
      await page.goto(url(path), { waitUntil: "hydration" })
      return page
    }

    const card = (page: Page) =>
      page.getByRole("listitem").filter({ hasText: calendar.name }).first()

    async function saveName(page: Page, name: string) {
      await page.getByTestId("public-name-input").fill(name)
      await page.getByTestId("public-name-save").click()
      await page.getByText("Public name saved.").first().waitFor()
    }

    async function fits(page: Page) {
      const width = await page.evaluate(() => document.documentElement.scrollWidth)
      expect(width).toBe(viewport.width)
    }

    beforeAll(async () => {
      ;[author, reporter, moderator] = await Promise.all([
        createUser("Google Name"),
        createUser("Reporter"),
        createUser("Moderator", "moderator")
      ])
      calendar = await createCalendar((await createWorld(author)).id)
      const { error } = await admin
        .from("calendars")
        .update({
          list_on_explore: true,
          review_status: "approved",
          reviewed_at: new Date().toISOString()
        })
        .eq("id", calendar.id)
      if (error) throw error
    })

    afterAll(async () => {
      await Promise.all(pages.map((page) => page.close()))
      await Promise.all([author, reporter, moderator].map(deleteUser))
    })

    it("names nobody until they choose a name", async () => {
      const explore = await open("/explore")
      await card(explore).getByText("an unnamed author").waitFor()

      const page = await open("/my/account", author)
      await saveName(page, firstName)
      await page.getByTestId("public-name-see").click()
      await page.getByTestId("profile-own").waitFor()
      expect(await page.getByTestId("profile-name").innerText()).toBe(firstName)
    })

    it("leads a visitor from Explore to the profile, then to a calendar", async () => {
      const page = await open("/explore")
      await card(page).getByRole("link", { name: firstName }).click()
      await page.waitForURL(url(`/users/${author.id}`))
      await page.getByTestId("profile-name").getByText(firstName).waitFor()
      await fits(page)
      const content = await page.content()
      expect(content).not.toContain(author.email)
      expect(content).not.toContain("Google Name")

      await page.getByTestId("profile-world").getByRole("link", { name: calendar.name }).click()
      await page.waitForURL(url(`/calendars/${calendar.short_id}`))
    })

    it("lets someone report the account, once", async () => {
      const page = await open(`/users/${author.id}`, reporter)
      const report = page.getByRole("button", { name: "Report this account" })
      await report.click()
      await page.getByTestId("report-group-hate").click()
      await page.getByTestId("report-reason-transphobia").click()
      await page.getByTestId("report-send").click()
      await page.getByText("A moderator will look at it.").first().waitFor()
      await page.getByRole("dialog").waitFor({ state: "detached" })

      await report.click()
      await page.getByText("You already reported this account").waitFor()
    })

    it("lets a moderator remove the name from the report", async () => {
      const page = await open("/admin/reports?target=account", moderator)
      await page.getByRole("link", { name: firstName }).filter({ visible: true }).click()
      await page.waitForURL(url(`/admin/accounts/${author.id}`))
      await page.getByTestId("report-entry").getByText("Transphobia").waitFor()
      await fits(page)

      await page.getByTestId("account-remove-name").click()
      await page.getByTestId("account-remove-name").waitFor({ state: "detached" })
      expect(await page.getByTestId("moderation-title").innerText()).toBe(author.email)
      expect(await page.getByTestId("removed-name").innerText()).toContain(firstName)

      const explore = await open("/explore")
      await card(explore).getByText("an unnamed author").waitFor()
    })

    it("tells the person, until they choose another name", async () => {
      const page = await open("/my/account", author)
      await page
        .getByTestId("public-name-removed")
        .getByRole("link", { name: "rules of the site" })
        .waitFor()
      await page.getByTestId("public-name-input").fill(firstName.toUpperCase())
      await page.getByTestId("public-name-save").click()
      await page.getByTestId("public-name-error").getByText("Choose another one").waitFor()
      await fits(page)

      await saveName(page, secondName)
      await page.getByTestId("public-name-removed").waitFor({ state: "detached" })

      const explore = await open("/explore")
      await card(explore).getByRole("link", { name: secondName }).waitFor()
    })

    it("has no profile any more once the account is closed", async () => {
      const page = await open("/my/account", author)
      await page.getByTestId("account-delete").click()
      await page.getByTestId("account-delete-confirm").click()
      await page.getByTestId("account-closed").waitFor()
      expect(await page.getByTestId("public-name").count()).toBe(0)

      const visitor = await open(`/users/${author.id}`)
      await visitor.getByTestId("profile-not-found").waitFor()
      expect(await visitor.content()).not.toContain(secondName)
    })
  })
})
