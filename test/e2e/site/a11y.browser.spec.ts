import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  admin,
  clearModeration,
  createCalendar,
  createCharacter,
  createRelationship,
  createRelationshipMap,
  createSection,
  createEvent,
  createShowcaseCalendar,
  createUser,
  createWorld,
  deleteUser,
  reportContent,
  type TestUser
} from "../helpers/supabase"
import { showView } from "../helpers/calendarOptions"
import { violations } from "../helpers/a11y"

/** Each width in both colour modes: muted text and dimmed text are lighter in light mode */
const viewports = [
  { width: 1440, height: 900 },
  { width: 375, height: 812 }
].flatMap((size) => (["dark", "light"] as const).map((mode) => ({ ...size, mode })))

describe("accessibility", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let worldId: number
  let calendarId: number
  let characterId: number
  let characterShortId: string
  let map: { id: number; short_id: string }
  let shortId: string
  let showcaseShortId: string
  let moderator: TestUser
  let reporter: TestUser
  let leaver: TestUser
  let banned: TestUser
  let reportedId: number

  beforeAll(async () => {
    gm = await createUser("A11y GM")
    worldId = (await createWorld(gm)).id
    const calendar = await createCalendar(worldId)
    calendarId = calendar.id
    shortId = calendar.short_id
    const character = await createCharacter(worldId, "Ysolde Marrow", {
      description: "Harbour captain",
      birth: { day: 1, month: -1, year: 1418 }
    })
    characterId = character.id
    characterShortId = character.short_id
    await createSection(characterId, "Story", { content: "<p>Born on a barge.</p>" })
    const tobin = await createCharacter(worldId, "Tobin", { hidden: true })
    const mira = await createCharacter(worldId, "Mira")
    await createRelationship(characterId, { characterId: mira.id }, "rival")
    const siege = await createEvent(calendar.id, "Siege", { day: 9, month: 1, year: 5 })
    await createRelationship(characterId, { eventId: siege.id }, "strategist")
    map = await createRelationshipMap(worldId, "Crew", [
      ...[characterId, mira.id, tobin.id].map((id) => ({ characterId: id })),
      { eventId: siege.id }
    ])
    const born = { day: 12, month: 1, year: 5 }
    await Promise.all([
      createCharacter(worldId, "Newborn", { calendar_id: calendar.id, birth: born }),
      createCharacter(worldId, "Hask", {
        calendar_id: calendar.id,
        birth: { ...born, year: 1 },
        death: { ...born, day: 20 }
      }),
      createCharacter(worldId, "Veil", { calendar_id: calendar.id, birth: born, hidden: true })
    ])
    await createSection(characterId, "Secrets", { content: "<p>Hers.</p>", hidden: true })
    showcaseShortId = (await createShowcaseCalendar(gm)).short_id
    await createEvent(
      calendar.id,
      "Council",
      { day: 25, month: 1, year: 5 },
      {
        description: `<p>With <span data-character="${character.short_id}">Ysolde Marrow</span>.</p>`
      }
    )
    const reported = await createEvent(calendar.id, "Market day", { day: 3, month: 1, year: 5 })
    reportedId = reported.id
    ;[moderator, reporter, leaver, banned] = await Promise.all([
      createUser("A11y moderator", "moderator"),
      createUser("A11y reporter"),
      createUser("A11y leaver"),
      createUser("A11y banned")
    ])
    await reportContent(reporter, "event", reportedId)
    const { error } = await admin.from("account_bans").insert({
      user_id: banned.id,
      reasons: ["insults", "harassment"],
      note: "<p>Three events insult a player.</p>",
      expires_at: new Date(Date.now() + 7 * 86_400_000).toISOString()
    })
    if (error) throw error
    await admin.from("profiles").update({ name: "A11y author" }).eq("user_id", gm.id)
    // An orphan: the sidebar's button has a count, and the orphaned events page a card
    await createEvent(
      calendar.id,
      "Lost festival",
      { day: 21, month: -1, year: 5 },
      { removed_months: { startDate: "Quarto" }, orphaned: true }
    )
  })
  afterAll(async () => {
    await clearModeration(worldId)
    await Promise.all([gm, moderator, reporter, leaver, banned].map(deleteUser))
  })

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
        "/privacy",
        "/rules",
        `/users/${gm.id}`,
        `/calendars/${showcaseShortId}`,
        `/calendars/${shortId}`,
        `/characters/${characterShortId}`,
        "/characters/no-such-character",
        `/maps/${map.short_id}`,
        "/maps/no-such-map",
        "/no-such-page"
      ]) {
        await page.goto(url(path), { waitUntil: "hydration" })
        expect({ path, violations: await violations(page) }).toEqual({ path, violations: [] })
      }
      await page.close()
    })

    it("passes on the GM's pages", async () => {
      const page = await open(viewport, gm)

      for (const path of [
        "/my/",
        `/my/worlds/${worldId}`,
        `/my/worlds/${worldId}/characters`,
        `/my/characters/${characterId}`,
        `/my/maps/${map.id}`
      ]) {
        await page.goto(url(path), { waitUntil: "hydration" })
        expect({ path, violations: await violations(page) }).toEqual({ path, violations: [] })
      }
      await page.close()
    })

    it("passes on the account page, open, asking to delete, then closed", async () => {
      const page = await open(viewport, leaver)
      await page.goto(url("/my/account"), { waitUntil: "hydration" })
      await page.getByTestId("account-delete").waitFor()
      expect(await violations(page)).toEqual([])

      await page.getByTestId("account-delete").click()
      await page.getByTestId("account-delete-dialog").waitFor()
      expect(await violations(page, '[role="alertdialog"]')).toEqual([])

      const { error } = await admin.from("account_deletions").insert({ user_id: leaver.id })
      expect(error).toBeNull()
      await page.goto(url("/my/account"), { waitUntil: "hydration" })
      await page.getByTestId("account-closed").waitFor()
      expect(await violations(page)).toEqual([])

      await admin.from("account_deletions").delete().eq("user_id", leaver.id)
      await page.close()
    })

    it("passes on the account page of someone banned", async () => {
      const page = await open(viewport, banned)
      await page.goto(url("/my/account"), { waitUntil: "hydration" })
      await page.getByTestId("account-banned").waitFor()
      expect(await violations(page)).toEqual([])
      await page.close()
    })

    it("passes on the moderators' pages", async () => {
      const page = await open(viewport, moderator)

      for (const path of [
        "/admin",
        "/admin/reports",
        `/admin/reports/event/${reportedId}`,
        "/admin/accounts",
        `/admin/accounts/${gm.id}`,
        `/admin/accounts/${banned.id}`,
        "/admin/validation",
        `/admin/calendars/${calendarId}`,
        "/admin/hidden",
        "/admin/history"
      ]) {
        await page.goto(url(path), { waitUntil: "hydration" })
        expect({ path, violations: await violations(page) }).toEqual({ path, violations: [] })
      }
      await page.close()
    })

    it("passes on the report dialog, once a group of reasons is open", async () => {
      const page = await open(viewport, reporter)
      await page.goto(url(`/users/${gm.id}`), { waitUntil: "hydration" })
      await page.getByRole("button", { name: "Report this account" }).click()
      await page.getByTestId("report-group-hate").click()
      await page.getByTestId("report-reason-transphobia").waitFor()
      expect(await violations(page, '[role="dialog"]')).toEqual([])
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

    it("passes on the GM's events page, with a selection and its dialog", async () => {
      const page = await open(viewport, gm)
      await page.goto(url(`/my/calendars/${calendarId}/events`), { waitUntil: "hydration" })
      await page.getByTestId("events-count").waitFor()
      expect(await violations(page)).toEqual([])

      const row = page.getByTestId("event-row").filter({ hasText: "Market day" })
      await row.getByTestId("event-row-select").click()
      await row.getByTestId("event-row-toggle").click()
      await page.getByTestId("events-bulk-bar").waitFor()
      expect(await violations(page)).toEqual([])

      await page.getByTestId("events-bulk-delete").click()
      await page.getByTestId("events-delete-form").waitFor()
      expect(await violations(page, '[role="alertdialog"]')).toEqual([])
      await page.getByTestId("events-delete-cancel").click()
      await page.getByTestId("events-delete-form").waitFor({ state: "detached" })

      await page.getByTestId("events-bulk-edit").click()
      await page.getByTestId("bulk-place-change").click()
      await page.getByTestId("bulk-new-place").waitFor()
      await page.getByTestId("bulk-dates-later").click()
      await page.getByTestId("bulk-dates-preview").waitFor()
      expect(await violations(page, '[role="dialog"]')).toEqual([])
      await page.close()
    })

    it("passes on the GM's orphaned events page", async () => {
      const page = await open(viewport, gm)
      await page.goto(url(`/my/calendars/${calendarId}/events/orphans`), { waitUntil: "hydration" })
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

      expect(await page.getByTestId("character-date").count()).toBe(4)
      await page.getByRole("button", { name: "Veil, birth" }).click()
      await page.getByTestId("character-date-private").waitFor()
      expect(await violations(page, '[data-testid="character-date-details"]')).toEqual([])
      await page.keyboard.press("Escape")

      await page.getByRole("button", { name: "New event" }).click()
      await page.getByRole("dialog").locator(".tiptap").waitFor()
      expect(await violations(page, '[role="dialog"]')).toEqual([])
      await page.close()
    })

    it("passes on a linked character's card, and on the form with its list of characters", async () => {
      const page = await open(viewport, gm)
      await page.goto(url(`/calendars/${shortId}`), { waitUntil: "hydration" })

      await page.locator("button.event-button", { hasText: "Council" }).first().click()
      await page.locator("a.character-mention").hover()
      await page.getByTestId("character-mention-card").waitFor()
      expect(await violations(page, ".event-popover")).toEqual([])
      expect(await violations(page, '[data-testid="character-mention-popover"]')).toEqual([])
      await page.keyboard.press("Escape")
      await page.getByTestId("character-mention-card").waitFor({ state: "detached" })
      await page.keyboard.press("Escape")
      await page.locator(".event-popover").waitFor({ state: "detached" })

      const day = page.getByTestId("day-create-overlay").nth(16)
      await day.dispatchEvent("click")
      await page.getByRole("dialog", { name: "Add an event" }).waitFor()
      await page.getByTestId("editor-mention").click()
      await page.getByRole("option", { name: /Tobin/ }).waitFor()
      expect(await violations(page, '[role="dialog"]')).toEqual([])
      await page.close()
    })

    it("passes on the characters' ages, in their tab and in an event", async () => {
      const page = await open(viewport, gm)
      await page.goto(url(`/calendars/${shortId}`), { waitUntil: "hydration" })
      const openTools = page.getByTestId("calendar-sidebar-open")
      if (await openTools.isVisible()) await openTools.click()
      await page.getByTestId("calendar-sidebar-tab-ages").click()
      const pins = page.getByRole("button", { name: /^Pin / })
      for (const name of await pins.evaluateAll((all) => all.map((pin) => pin.ariaLabel!))) {
        await page.getByRole("button", { name, exact: true }).click()
      }
      expect(await violations(page, '[data-testid="calendar-sidebar"]')).toEqual([])
      const menu = page.getByRole("menu")
      const checkMenu = async (list: "calendar" | "event") => {
        await page
          .getByTestId(`${list}-ages-row`)
          .getByRole("button", { name: "Actions for Hask" })
          .click()
        await menu.getByRole("menuitem", { name: /Go to the death/ }).waitFor()
        expect(await violations(page, "[role=menu]")).toEqual([])
        await page.keyboard.press("Escape")
        await menu.waitFor({ state: "detached" })
      }
      await checkMenu("calendar")
      await page.keyboard.press("Escape")

      await page.locator("button.event-button", { hasText: "Market day" }).first().click()
      await page.getByTestId("event-ages-row").first().waitFor()
      expect(await violations(page, ".event-popover")).toEqual([])
      await checkMenu("event")
      await page.close()
    })
  })
})
