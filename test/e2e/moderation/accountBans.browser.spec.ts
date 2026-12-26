import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  admin,
  clearModeration,
  createCalendar,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  reportContent,
  uid,
  type TestUser
} from "../helpers/supabase"

type Page = Awaited<ReturnType<typeof createPage>>

const EVENT = "Duel with the referee"

describe("account bans", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  describe.each([
    { width: 1440, height: 900 },
    { width: 375, height: 812 }
  ])("at $width px", (viewport) => {
    const name = `Ash ${uid()}`

    let author: TestUser
    let reporter: TestUser
    let moderator: TestUser
    let boss: TestUser
    let worldId: number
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

    async function fits(page: Page) {
      const width = await page.evaluate(() => document.documentElement.scrollWidth)
      expect(width).toBe(viewport.width)
    }

    const openAccount = (user: TestUser) => open(`/admin/accounts/${author.id}`, user)
    const note = (page: Page) => page.getByTestId("ban-note").locator(".tiptap")

    async function exploreLists() {
      const page = await open("/explore")
      await page.getByRole("heading", { level: 2 }).first().waitFor()
      await page.waitForLoadState("networkidle")
      return (await page.getByText(calendar.name).count()) > 0
    }

    async function seesCalendar(user?: TestUser) {
      const page = await open(`/calendars/${calendar.short_id}`, user)
      const missing = page.getByRole("heading", { name: "Calendar not found" })
      const event = page.locator("button.event-button", { hasText: EVENT }).first()
      await missing.or(event).first().waitFor()
      return (await missing.count()) === 0
    }

    async function storedBan() {
      const { data, error } = await admin
        .from("account_bans")
        .select("reasons, note, expires_at")
        .eq("user_id", author.id)
        .maybeSingle()
      expect(error).toBeNull()
      return data
    }

    beforeAll(async () => {
      ;[author, reporter, moderator, boss] = await Promise.all([
        createUser("Google Name"),
        createUser("Reporter"),
        createUser("Moderator", "moderator"),
        createUser("Boss", "admin")
      ])
      worldId = (await createWorld(author)).id
      calendar = await createCalendar(worldId)
      const event = await createEvent(calendar.id, EVENT, { day: 3, month: 1, year: 5 })
      for (const { error } of await Promise.all([
        admin.from("profiles").update({ name }).eq("user_id", author.id),
        admin
          .from("calendars")
          .update({
            list_on_explore: true,
            review_status: "approved",
            reviewed_at: new Date().toISOString()
          })
          .eq("id", calendar.id)
      ])) {
        if (error) throw error
      }
      await reportContent(reporter, "event", event.id)
    })

    afterAll(async () => {
      await Promise.all(pages.map((page) => page.close()))
      await clearModeration(worldId)
      await Promise.all([author, reporter, moderator, boss].map(deleteUser))
    })

    it("shows the account's content before the ban", async () => {
      expect(await seesCalendar()).toBe(true)
      expect(await exploreLists()).toBe(true)
    })

    it("lists accounts that are not banned, or only the banned ones", async () => {
      const page = await open(`/admin/accounts?q=${reporter.email}&page=99`, moderator)
      const account = page.getByRole("link", { name: reporter.email }).filter({ visible: true })
      await account.waitFor()
      await page.waitForURL(url(`/admin/accounts?q=${reporter.email}`))
      await fits(page)

      await page.getByTestId("accounts-status-banned").click()
      await page.getByTestId("accounts-empty").waitFor()
      expect(await account.count()).toBe(0)
      await fits(page)

      await page.getByTestId("accounts-status-all").click()
      await account.click()
      await page.waitForURL(url(`/admin/accounts/${reporter.id}`))
    })

    it("lets a moderator ban the owner of a reported event for a week", async () => {
      const page = await open("/admin/reports", moderator)
      await page
        .getByRole("link", { name: EVENT })
        .filter({ visible: true })
        .and(page.locator('[href^="/admin/reports/event/"]'))
        .first()
        .click()
      await page.getByTestId("owner-link").filter({ visible: true }).first().click()
      await page.waitForURL(url(`/admin/accounts/${author.id}`))
      await page.getByTestId("ban-duration-7").waitFor()
      expect(await page.getByTestId("ban-duration-definitive").count()).toBe(0)
      await fits(page)

      await page.getByTestId("ban-send").click()
      await page.getByTestId("ban-reasons-error").waitFor()
      await page.getByTestId("ban-duration-error").waitFor()
      expect(await storedBan()).toBeNull()

      await page.getByTestId("ban-reason-insults").click()
      await page.getByTestId("ban-reason-harassment").click()
      await page.getByTestId("ban-duration-7").click()
      await note(page).fill("Three events insult a player.")
      await page.getByTestId("ban-send").click()
      await page.getByTestId("account-unban").waitFor()
      await fits(page)
      expect((await storedBan())?.reasons).toEqual(["insults", "harassment"])
    })

    it("hides everything of theirs from visitors", async () => {
      expect(await seesCalendar()).toBe(false)
      expect(await exploreLists()).toBe(false)
      const profile = await open(`/users/${author.id}`)
      await profile.getByTestId("profile-not-found").waitFor()
      expect(await profile.content()).not.toContain(name)
    })

    it("tells the person why and until when, on their account page only", async () => {
      const page = await open("/my/account", author)
      const notice = page.getByTestId("account-banned")
      const end = new Date((await storedBan())!.expires_at).toLocaleDateString("en", {
        day: "numeric",
        month: "long",
        year: "numeric"
      })
      await notice.getByRole("heading", { name: `banned until ${end}` }).waitFor()
      const reasons = notice.getByTestId("account-banned-reasons").getByRole("listitem")
      expect(await reasons.allInnerTexts()).toEqual(["Insults", "Harassment"])
      await notice.getByText("Three events insult a player.").waitFor()
      expect(
        await notice.getByRole("link", { name: "rpg@alexcreates.fr" }).getAttribute("href")
      ).toMatch(/^mailto:rpg@alexcreates\.fr\?/)
      await fits(page)

      expect(await seesCalendar(author)).toBe(true)
      const calendarPage = pages.at(-1)!
      expect(await calendarPage.getByText(/banned/i).count()).toBe(0)

      const home = await open("/my", author)
      await home.getByRole("button", { name: "Add a world" }).first().waitFor()
      expect(await home.getByText(/banned/i).count()).toBe(0)
    })

    it("refuses what they try to create", async () => {
      const page = await open("/my", author)
      await page.getByRole("button", { name: "Add a world" }).first().click()
      const dialog = page.getByRole("alertdialog")
      await dialog.locator("#new-world-name").fill("Another world")
      await dialog.getByRole("button", { name: "Save" }).click()
      await page.getByText("Your account is banned. See your account settings.").first().waitFor()

      expect(await dialog.locator("#new-world-name").inputValue()).toBe("Another world")
      const { count } = await admin
        .from("worlds")
        .select("id", { count: "exact", head: true })
        .eq("gm_id", author.id)
      expect(count).toBe(1)
    })

    it("asks an admin to confirm before a definitive ban", async () => {
      const list = await open("/admin/accounts", boss)
      await fits(list)
      await list.getByRole("link", { name }).filter({ visible: true }).click()
      await list.waitForURL(url(`/admin/accounts/${author.id}`))

      await list.getByTestId("ban-reason-insults").click()
      await list.getByTestId("ban-reason-harassment").click()
      await list.getByTestId("ban-reason-spam").click()
      await list.getByTestId("ban-duration-definitive").click()
      await note(list).fill("The same advert in ten calendars.")
      await list.getByTestId("ban-send").click()

      const dialog = list.getByTestId("ban-confirm-dialog")
      await dialog.getByText(`Ban ${name} for good?`).waitFor()
      await fits(list)
      await dialog.getByTestId("ban-confirm-back").click()
      await dialog.waitFor({ state: "detached" })
      expect((await storedBan())?.expires_at).not.toBeNull()

      await list.getByTestId("ban-send").click()
      await dialog.getByTestId("ban-confirm").click()
      await dialog.waitFor({ state: "detached" })
      await list.getByTestId("account-ban").getByText("Definitive").waitFor()
      expect(await storedBan()).toMatchObject({ reasons: ["spam"], expires_at: null })
    })

    it("tells the person, and leaves the moderator nothing to lift", async () => {
      const page = await open("/my/account", author)
      const notice = page.getByTestId("account-banned")
      await notice.getByText("This ban has no end date.").waitFor()
      await notice.getByText("The same advert in ten calendars.").waitFor()
      const reasons = notice.getByTestId("account-banned-reasons").getByRole("listitem")
      expect(await reasons.allInnerTexts()).toEqual(["Spam"])

      const other = await openAccount(moderator)
      await other.getByTestId("account-adminsOnly").waitFor()
      expect(await other.getByTestId("account-unban").count()).toBe(0)
      expect(await other.getByTestId("ban-form").count()).toBe(0)
    })

    it("brings everything back once an admin lifts it", async () => {
      const page = await openAccount(boss)
      await page.getByTestId("account-unban").click()
      await page.getByTestId("account-unban").waitFor({ state: "detached" })
      expect(await storedBan()).toBeNull()

      expect(await seesCalendar()).toBe(true)
      expect(await exploreLists()).toBe(true)
      const account = await open("/my/account", author)
      await account.getByTestId("account-delete").waitFor()
      expect(await account.getByTestId("account-banned").count()).toBe(0)
    })

    it("keeps the three decisions in the history", async () => {
      const page = await open("/admin/history", moderator)
      const entries = page.getByTestId("history-entry").filter({ hasText: name })
      await entries.first().waitFor()
      const texts = await entries.allInnerTexts()
      expect(texts).toHaveLength(3)
      expect(texts[0]).toContain("lifted the ban")
      expect(texts[1]).toContain("for good, for spam.")
      expect(texts[1]).toContain("The same advert in ten calendars.")
      expect(texts[2]).toContain("for insults and harassment.")
      expect(texts[2]).toContain("Three events insult a player.")
      await fits(page)

      await entries.first().getByTestId("see-account").click()
      await page.waitForURL(url(`/admin/accounts/${author.id}`))
    })

    it("ends a temporary ban without anyone acting", async () => {
      const expiresAt = Date.now() + 6000
      const { error } = await admin.from("account_bans").insert({
        user_id: author.id,
        reasons: ["spam"],
        expires_at: new Date(expiresAt).toISOString()
      })
      expect(error).toBeNull()
      expect(await seesCalendar()).toBe(false)

      await new Promise((resolve) => setTimeout(resolve, expiresAt - Date.now() + 500))
      expect(await seesCalendar()).toBe(true)
    })
  })
})
