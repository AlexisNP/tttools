import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import { openBlankCalendarForm } from "../helpers/calendarForm"
import {
  admin,
  createCalendar,
  createCategory,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  uid,
  type TestUser
} from "../helpers/supabase"

type Page = Awaited<ReturnType<typeof createPage>>

/**
 * Event categories, edited in the calendar's edit dialog (from the calendar page's navbar), and
 * hidden categories making their events private. Each calendar has Décès (black) and Naissance
 * (lime), one event in each, and an event without a category, all on today, 10 Secundo 5.
 */
describe("event categories", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let worldId: number

  beforeAll(async () => {
    gm = await createUser("Categories GM")
    worldId = (await createWorld(gm)).id
  })
  afterAll(() => deleteUser(gm))

  async function createCategoriesCalendar() {
    const calendar = await createCalendar(worldId, "published", { name: `Calendrier ${uid()}` })
    const [death, birth] = await Promise.all([
      createCategory(calendar.id, "Décès", "black"),
      createCategory(calendar.id, "Naissance", "lime")
    ])
    await Promise.all([
      createEvent(calendar.id, "Mort du roi", undefined, { category: death!.id }),
      createEvent(calendar.id, "Naissance du prince", undefined, { category: birth!.id }),
      createEvent(calendar.id, "Grand bal")
    ])
    return { calendar, death: death!, birth: birth! }
  }

  async function openPage(path: string, { width = 1440, asGm = false } = {}) {
    const page = await createPage(undefined, { viewport: { width, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...(asGm ? gm.cookies.map((c) => ({ ...c, url: url("/") })) : [])
      ])
    await page.goto(url(path), { waitUntil: "hydration" })
    return page
  }

  const eventTile = (page: Page, title: string) =>
    page.locator("button.event-button", { hasText: title })
  const storedCategories = async (calendarId: number) =>
    (
      await admin
        .from("calendar_event_categories")
        .select("id, name, color, hidden")
        .eq("calendar_id", calendarId)
        .order("name")
    ).data!

  it("replaces the categories button with an edit button, for the GM only", async () => {
    const { calendar } = await createCategoriesCalendar()

    const visitor = await openPage(`/calendars/${calendar.short_id}`)
    expect(await visitor.getByTestId("edit-calendar").count()).toBe(0)
    await visitor.close()

    const page = await openPage(`/calendars/${calendar.short_id}`, { asGm: true })
    await page.getByTestId("edit-calendar").click()
    const dialog = page.getByRole("alertdialog")
    await expect.poll(() => dialog.locator("h2").textContent()).toContain(calendar.name)
    await page.close()
  })

  it("adds, hides and deletes categories, warning about the events of a deleted one", async () => {
    const { calendar, death } = await createCategoriesCalendar()
    const page = await openPage(`/calendars/${calendar.short_id}`, { asGm: true })
    expect(await eventTile(page, "Mort du roi").getAttribute("class")).not.toContain("is-hidden")

    await page.getByTestId("edit-calendar").click()
    const dialog = page.getByRole("alertdialog")
    await dialog.getByRole("tab", { name: "Categories" }).click()
    const names = () =>
      dialog
        .getByTestId("category-name")
        .evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value))
    expect(await names()).toEqual(["Décès", "Naissance"])

    await dialog.getByTestId("new-category-name").fill("Bataille")
    await dialog.getByTestId("new-category-name").press("Enter")
    expect(await names()).toEqual(["Décès", "Naissance", "Bataille"])

    await dialog.getByTestId("category-toggle").first().click()
    await dialog.getByTestId("category-hidden").first().click()
    await dialog.getByRole("button", { name: "Delete Naissance" }).click()
    await expect
      .poll(() => dialog.getByTestId("category-events").locator("li").allTextContents())
      .toEqual(["Naissance: 1 event"])

    await dialog.getByRole("button", { name: "Save" }).click()
    await expect.poll(() => dialog.isVisible()).toBe(false)

    expect(await storedCategories(calendar.id)).toEqual([
      { id: expect.any(Number), name: "Bataille", color: expect.any(String), hidden: false },
      { id: death.id, name: "Décès", color: "black", hidden: true }
    ])
    const { data: born } = await admin
      .from("calendar_events")
      .select("category")
      .eq("title", "Naissance du prince")
      .eq("calendar_id", calendar.id)
      .single()
    expect(born!.category).toBeNull()

    // The page shows the saved calendar without a reload: the GM sees the private event
    await expect
      .poll(() => eventTile(page, "Mort du roi").getAttribute("class"))
      .toContain("is-hidden")
    await page.close()
  })

  it("takes an event out of its category", async () => {
    const { calendar } = await createCategoriesCalendar()
    const page = await openPage(`/calendars/${calendar.short_id}`, { asGm: true, width: 375 })
    const stored = async () =>
      (
        await admin
          .from("calendar_events")
          .select("category")
          .eq("title", "Naissance du prince")
          .eq("calendar_id", calendar.id)
          .single()
      ).data!.category

    await eventTile(page, "Naissance du prince").first().click()
    await page.getByRole("button", { name: "Actions" }).click()
    await page.getByRole("option", { name: "Edit" }).click()
    const dialog = page.getByRole("dialog").filter({ has: page.locator("#new-event-title") })
    await dialog.getByTestId("event-category-remove").click()
    await expect.poll(() => dialog.getByTestId("event-category-chosen").count()).toBe(0)
    await dialog.getByRole("button", { name: "Save" }).click()

    await expect.poll(stored).toBeNull()
    await expect
      .poll(() => eventTile(page, "Naissance du prince").getAttribute("class"))
      .toContain("element-none")
    await page.close()
  })

  it("adds categories to an event, and hides some from visitors on that event only", async () => {
    const { calendar } = await createCategoriesCalendar()
    await createCategory(calendar.id, "Complots", "violet", true)
    const gmPage = await openPage(`/calendars/${calendar.short_id}`, { asGm: true })
    const openForm = async () => {
      await eventTile(gmPage, "Grand bal").dblclick()
      return gmPage.getByRole("dialog").filter({ has: gmPage.locator("#new-event-title") })
    }
    const save = async (dialog: Awaited<ReturnType<typeof openForm>>) => {
      await dialog.getByRole("button", { name: "Save" }).click()
      await expect.poll(() => dialog.count()).toBe(0)
    }
    const visitor = await openPage(`/calendars/${calendar.short_id}`)
    const seen = async () => {
      await visitor.goto(visitor.url(), { waitUntil: "hydration" })
      await eventTile(visitor, "Mort du roi").first().waitFor()
      if (!(await eventTile(visitor, "Grand bal").count())) return null
      await eventTile(visitor, "Grand bal").click()
      const names = visitor.getByTestId("event-categories").locator("li")
      await names.first().waitFor()
      return (await names.allTextContents()).map((name) => name.trim())
    }

    let dialog = await openForm()
    await dialog.getByTestId("event-category-add").click()
    for (const name of ["Naissance", "Décès"]) {
      await gmPage.getByTestId("event-category-option").filter({ hasText: name }).click()
    }
    await gmPage.keyboard.press("Escape")
    await dialog.getByTestId("event-colour").click()
    await gmPage.getByRole("option", { name: "Décès" }).click()
    await save(dialog)
    await expect
      .poll(() => eventTile(gmPage, "Grand bal").getAttribute("class"))
      .toContain("element-black")
    expect(await seen()).toEqual(["Décès", "Naissance"])

    dialog = await openForm()
    await dialog.getByRole("button", { name: "Hide Décès from visitors" }).click()
    await save(dialog)
    expect(await seen()).toEqual(["Naissance"])
    expect(await visitor.content()).not.toContain('"secret"')
    await expect
      .poll(() => eventTile(gmPage, "Grand bal").getAttribute("class"))
      .toContain("element-lime")

    dialog = await openForm()
    await dialog.getByTestId("event-category-add").click()
    await gmPage.getByTestId("event-category-option").filter({ hasText: "Complots" }).click()
    await gmPage.keyboard.press("Escape")
    await dialog.getByTestId("event-category-private").waitFor()
    await save(dialog)
    expect(await seen()).toBeNull()

    dialog = await openForm()
    await dialog.getByRole("button", { name: "Hide Complots from visitors" }).click()
    await expect.poll(() => dialog.getByTestId("event-category-private").count()).toBe(0)
    await save(dialog)
    expect(await seen()).toEqual(["Naissance"])
    expect(await visitor.content()).not.toContain("Complots")
    await visitor.close()
    await gmPage.close()
  })

  it("hides the events of a hidden category from visitors", async () => {
    const { calendar, death } = await createCategoriesCalendar()
    await admin.from("calendar_event_categories").update({ hidden: true }).eq("id", death.id)

    const visitor = await openPage(`/calendars/${calendar.short_id}`)
    await expect.poll(() => eventTile(visitor, "Grand bal").count()).toBe(1)
    expect(await eventTile(visitor, "Naissance du prince").count()).toBe(1)
    expect(await eventTile(visitor, "Mort du roi").count()).toBe(0)
    await visitor.close()

    const page = await openPage(`/calendars/${calendar.short_id}`, { asGm: true })
    await expect.poll(() => eventTile(page, "Mort du roi").count()).toBe(1)
    await eventTile(page, "Mort du roi").click()
    // The popover's badge
    await expect.poll(() => page.getByText("Hidden", { exact: true }).count()).toBeGreaterThan(0)
    await page.close()
  })

  it("edits the calendar from the options menu on phones, without overflowing", async () => {
    const { calendar } = await createCategoriesCalendar()
    const page = await openPage(`/calendars/${calendar.short_id}`, { width: 375, asGm: true })
    expect(await page.getByTestId("edit-calendar").isVisible()).toBe(false)

    await page.getByRole("button", { name: "Calendar options" }).click()
    await page.getByTestId("options-edit-calendar").click()
    const dialog = page.getByRole("alertdialog")
    await dialog.getByRole("tab", { name: "Categories" }).click()
    await dialog.getByTestId("category-toggle").first().click()
    await expect.poll(() => dialog.getByTestId("category-hidden").count()).toBe(1)

    expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true
    )
    await page.close()
  })

  it("creates a calendar with categories", async () => {
    const name = `Calendrier ${uid()}`
    const page = await openPage(`/my/worlds/${worldId}`, { asGm: true })
    await openBlankCalendarForm(page)
    const dialog = page.getByRole("alertdialog")
    await dialog.locator("#new-calendar-name").fill(name)

    await dialog.getByRole("tab", { name: "Months" }).click()
    await dialog.locator("#new-month-name").fill("Primo")
    await dialog.locator("#new-month-days").fill("30")
    await dialog
      .locator("#new-month-days")
      .locator("xpath=../following-sibling::div//button")
      .first()
      .click()

    await dialog.getByRole("tab", { name: "Categories" }).click()
    await dialog.getByTestId("new-category-name").fill("Secret")
    await dialog.getByTestId("add-category").click()
    await dialog.getByTestId("category-hidden").click()

    await dialog.getByRole("button", { name: "Save" }).click()
    await expect.poll(() => dialog.isVisible()).toBe(false)

    const { data: created } = await admin.from("calendars").select("id").eq("name", name).single()
    expect(await storedCategories(created!.id)).toEqual([
      { id: expect.any(Number), name: "Secret", color: expect.any(String), hidden: true }
    ])
    await page.close()
  })
})
