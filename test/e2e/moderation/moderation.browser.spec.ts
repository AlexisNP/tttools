import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import { openCalendarUpdateForm } from "../helpers/calendarForm"
import {
  clearModeration,
  createCalendar,
  createCharacter,
  createEvent,
  createSection,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

type Page = Awaited<ReturnType<typeof createPage>>

const PHONE = { width: 375, height: 812 }
const EVENT = "Win a free campaign"
const CHARACTER = "Ysolde Marrow"

describe("moderation", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let reporter: TestUser
  let moderator: TestUser
  let otherModerator: TestUser
  let worldId: number
  let calendar: { id: number; short_id: string; name: string }
  let eventId: number
  let character: { id: number; short_id: string }
  const pages: Page[] = []

  async function open(path: string, user?: TestUser, viewport = { width: 1440, height: 900 }) {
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

  const tile = (page: Page, title: string) =>
    page.locator("button.event-button", { hasText: title }).first()

  beforeAll(async () => {
    ;[gm, reporter, moderator, otherModerator] = await Promise.all([
      createUser("Moderated GM"),
      createUser("Reporter"),
      createUser("Moderator", "moderator"),
      createUser("Other Moderator", "moderator")
    ])
    worldId = (await createWorld(gm)).id
    calendar = await createCalendar(worldId, "published", { list_on_explore: true })
    eventId = (await createEvent(calendar.id, EVENT, { day: 3, month: 1, year: 5 })).id
    await createEvent(calendar.id, "Market day", { day: 8, month: 1, year: 5 })
    character = await createCharacter(worldId, CHARACTER, { calendar_id: calendar.id })
    await createSection(character.id, "Story", { content: "<p>Buy cheap keys.</p>" })
  })

  afterAll(async () => {
    await Promise.all(pages.map((page) => page.close()))
    await clearModeration(worldId)
    await Promise.all([gm, reporter, moderator, otherModerator].map(deleteUser))
  })

  it("keeps the dashboard from other users", async () => {
    const page = await open("/admin", reporter)
    expect(await page.getByTestId("moderation-sections").count()).toBe(0)
    expect(await page.textContent("body")).toContain("404")
  })

  it("lets a user report an event", async () => {
    const page = await open(`/calendars/${calendar.short_id}`, reporter)
    await tile(page, EVENT).click()
    await page.getByRole("button", { name: "Report the event" }).click()
    await page.getByTestId("report-group-spam").click()
    await page.getByTestId("report-send").click()
    await page.getByText("A moderator will look at it.").first().waitFor()
  })

  it("lets a moderator hide it, with a note", async () => {
    const page = await open("/admin/reports", moderator)
    await page.getByTestId("reports-row").filter({ hasText: EVENT }).getByRole("link").click()
    await page.waitForURL(url(`/admin/reports/event/${eventId}`))
    await page.getByTestId("reported-title").filter({ hasText: EVENT }).waitFor()

    await page.getByTestId("review-hide").click()
    await page.getByTestId("review-note-error").waitFor()

    await page.getByTestId("review-panel").locator(".tiptap").fill("No advertising here.")
    await page.getByTestId("review-hide").click()
    await page.getByTestId("review-restore").waitFor()
  })

  it("hides the event from visitors", async () => {
    const page = await open(`/calendars/${calendar.short_id}`)
    await tile(page, "Market day").waitFor()
    expect(await tile(page, EVENT).count()).toBe(0)
  })

  it("tells the GM why, and lets them ask for a review", async () => {
    const page = await open(`/my/calendars/${calendar.id}`, gm)
    await tile(page, EVENT).click()
    const notice = page.getByTestId("moderation-notice-event")
    await notice.getByText("No advertising here.").waitFor()

    const request = notice.getByTestId("moderation-notice-request")
    await request.click()
    await notice.getByText("A moderator will answer here.").waitFor()
    expect(await request.isDisabled()).toBe(true)
  })

  it("lets the moderator restore it from the review requests", async () => {
    const page = await open("/admin/validation", moderator)
    await page
      .getByTestId("validation-request")
      .filter({ hasText: EVENT })
      .getByRole("link")
      .click()
    await page.getByTestId("review-restore").click()
    await page.getByTestId("review-hide").waitFor()

    const visitor = await open(`/calendars/${calendar.short_id}`)
    await tile(visitor, EVENT).waitFor()
  })

  it("lets a user report a character", async () => {
    const page = await open(`/characters/${character.short_id}`, reporter)
    await page.getByRole("button", { name: "Report the character" }).click()
    await page.getByTestId("report-group-spam").click()
    await page.getByTestId("report-send").click()
    await page.getByText("A moderator will look at it.").first().waitFor()
  })

  it("lets a moderator read its sections and hide it", async () => {
    const page = await open("/admin/reports", moderator)
    await page.getByTestId("reports-row").filter({ hasText: CHARACTER }).getByRole("link").click()
    await page.waitForURL(url(`/admin/reports/character/${character.id}`))
    await page.getByTestId("reported-section").getByText("Buy cheap keys.").waitFor()

    await page.getByTestId("review-panel").locator(".tiptap").fill("No advertising here.")
    await page.getByTestId("review-hide").click()
    await page.getByTestId("review-restore").waitFor()

    const visitor = await open(`/characters/${character.short_id}`)
    await visitor.getByRole("heading", { name: "Character not found" }).waitFor()
  })

  it("tells the GM why the character is hidden, until a moderator restores it", async () => {
    const page = await open(`/my/characters/${character.id}`, gm)
    const notice = page.getByTestId("moderation-notice-character")
    await notice.getByText("No advertising here.").waitFor()
    await notice.getByTestId("moderation-notice-request").click()
    await notice.getByText("A moderator will answer here.").waitFor()

    const validation = await open("/admin/validation", moderator)
    await validation
      .getByTestId("validation-request")
      .filter({ hasText: CHARACTER })
      .getByRole("link")
      .click()
    await validation.getByTestId("review-restore").click()
    await validation.getByTestId("review-hide").waitFor()

    const visitor = await open(`/characters/${character.short_id}`)
    await visitor.getByRole("heading", { name: CHARACTER }).waitFor()
  })

  it("lists a new calendar on Explore only once approved", async () => {
    const explore = await open("/explore")
    await explore.getByRole("heading", { level: 2 }).first().waitFor()
    await explore.waitForLoadState("networkidle")
    expect(await explore.getByText(calendar.name).count()).toBe(0)

    const page = await open(`/admin/calendars/${calendar.id}`, moderator)
    await page.getByTestId("calendar-approve").click()
    await page.getByTestId("calendar-review-status").getByText("Listed on Explore").waitFor()

    await explore.reload({ waitUntil: "networkidle" })
    await explore.getByText(calendar.name).first().waitFor()
  })

  it("keeps a public calendar off Explore until its GM lists it", async () => {
    const shared = await createCalendar(worldId, "draft")
    const link = `/calendars/${shared.short_id}`
    const edit = await open(`/my/worlds/${worldId}`, gm)

    async function save(change: (form: ReturnType<Page["getByRole"]>) => Promise<void>) {
      const form = await openCalendarUpdateForm(edit, shared.name)
      await change(form)
      await form.getByRole("button", { name: "Save", exact: true }).click()
      await form.waitFor({ state: "detached" })
    }
    const toggleListing = () => save((form) => form.getByTestId("calendar-list-on-explore").click())

    async function isShown(path: string, user?: TestUser) {
      const page = await open(path, user)
      await page.waitForLoadState("networkidle")
      return (await page.getByText(shared.name).count()) > 0
    }

    expect(await isShown(link)).toBe(false)

    await save(async (form) => {
      await form.locator("#new-calendar-state").click()
      await edit.getByRole("option", { name: "Public", exact: true }).click()
    })
    expect(await isShown(link)).toBe(true)
    expect(await isShown("/admin/validation", moderator)).toBe(false)

    await toggleListing()
    expect(await isShown("/explore")).toBe(false)
    const queue = await open("/admin/validation", moderator)
    await queue
      .getByTestId("validation-waiting")
      .filter({ hasText: shared.name })
      .getByRole("link")
      .first()
      .click()
    await queue.getByTestId("calendar-approve").click()
    await queue.getByTestId("calendar-review-status").getByText("Listed on Explore").waitFor()
    expect(await isShown("/explore")).toBe(true)

    await toggleListing()
    expect(await isShown("/explore")).toBe(false)
    expect(await isShown(link)).toBe(true)
  })

  it("tells a moderator when another one decides on the open report", async () => {
    const path = `/admin/reports/event/${eventId}`
    const page = await open(path, moderator)
    const other = await open(path, otherModerator)
    const note = page.getByTestId("review-panel").locator(".tiptap")
    await note.fill("My unfinished note")

    await other.getByTestId("review-panel").locator(".tiptap").fill("Still advertising.")
    await other.getByTestId("review-hide").click()
    await other.getByTestId("review-restore").waitFor()

    await page
      .getByTestId("other-decision")
      .getByText(`${otherModerator.email} hid the event "${EVENT}".`)
      .waitFor()
    await page.getByTestId("review-restore").waitFor()
    expect(await note.innerText()).toBe("My unfinished note")
    expect(await other.getByTestId("other-decision").count()).toBe(0)

    await page.getByTestId("review-restore").click()
    await page.getByTestId("review-hide").waitFor()
    await page.getByTestId("other-decision").waitFor({ state: "detached" })
    await other.getByTestId("other-decision").getByText("restored the event").waitFor()
  })

  it("tells a moderator when another one decides on the open calendar", async () => {
    const page = await open(`/admin/calendars/${calendar.id}`, moderator)
    const other = await open(`/admin/calendars/${calendar.id}`, otherModerator)

    await other.getByTestId("calendar-review-panel").locator(".tiptap").fill("Not ready yet.")
    await other.getByTestId("calendar-reject").click()
    await other.getByTestId("calendar-review-status").getByText("Not listed since").waitFor()

    await page
      .getByTestId("other-decision")
      .getByText(`${otherModerator.email} turned down the calendar "${calendar.name}".`)
      .waitFor()
    await page.getByTestId("calendar-approve").waitFor()
    expect(await other.getByTestId("other-decision").count()).toBe(0)
  })

  it("fits the dashboard on a phone", async () => {
    const page = await open("/admin", moderator, PHONE)
    for (const path of [
      "/admin",
      "/admin/reports",
      `/admin/reports/event/${eventId}`,
      `/admin/reports/character/${character.id}`,
      `/admin/accounts/${gm.id}`,
      "/admin/validation",
      `/admin/calendars/${calendar.id}`,
      "/admin/hidden",
      "/admin/history"
    ]) {
      await page.goto(url(path), { waitUntil: "hydration" })
      const width = await page.evaluate(() => document.documentElement.scrollWidth)
      expect({ path, width }).toEqual({ path, width: PHONE.width })
    }
  })
})
