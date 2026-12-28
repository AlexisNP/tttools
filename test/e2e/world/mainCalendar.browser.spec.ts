import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import type { Page } from "playwright-core"
import {
  createCalendar,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

describe("the main calendar of a world", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser

  beforeAll(async () => {
    gm = await createUser("Main Calendar GM")
  })
  afterAll(() => deleteUser(gm))

  async function createTwoCalendars() {
    const world = await createWorld(gm)
    await createCalendar(world.id, "published", { name: "Lunar" })
    await createCalendar(world.id, "published", { name: "Solar" })
    return world
  }

  async function open(path: string, user: TestUser | null = gm, onLive?: () => void) {
    const page = await createPage(undefined, { viewport: { width: 1440, height: 900 } })
    page.setDefaultTimeout(10_000)
    if (onLive) {
      page.on("websocket", (socket) =>
        socket.on("framereceived", ({ payload }) => {
          const message = String(payload)
          if (
            message.includes("realtime-world-channel") &&
            message.includes("Subscribed to PostgreSQL")
          ) {
            onLive()
          }
        })
      )
    } else {
      await page.routeWebSocket(/\/realtime\//, () => {})
    }
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...(user?.cookies ?? []).map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(path), { waitUntil: "hydration" })
    return page
  }

  const cards = (page: Page) => page.locator("li", { has: page.getByTestId("calendar-card-meta") })
  const card = (page: Page, name: string) => cards(page).filter({ hasText: name })
  const shown = (page: Page) =>
    cards(page).evaluateAll((items) =>
      items.map((item) => {
        const name = item.querySelector("a")!.getAttribute("aria-label")
        return item.querySelector('[data-testid="calendar-card-main"]') ? `${name}, main` : name
      })
    )

  async function chooseFromMenu(page: Page, name: string) {
    await card(page, name).getByTestId("calendar-card-menu").click()
    await page.getByTestId("calendar-card-make-main").click()
  }

  it("is the oldest one, until the GM chooses another from its card, for visitors too", async () => {
    const world = await createTwoCalendars()
    const page = await open(`/my/worlds/${world.id}`)
    await expect.poll(() => shown(page)).toEqual(["Lunar, main", "Solar"])

    await chooseFromMenu(page, "Solar")
    await expect.poll(() => shown(page)).toEqual(["Solar, main", "Lunar"])
    await page.getByText('"Solar" is now the main calendar.', { exact: true }).first().waitFor()

    await page.reload()
    await expect.poll(() => shown(page)).toEqual(["Solar, main", "Lunar"])
    await page.close()

    const profile = await open(`/users/${gm.id}`, null)
    const section = profile
      .getByTestId("profile-world")
      .filter({ has: profile.getByRole("heading", { name: world.name }) })
    await expect.poll(() => section.getByTestId("calendar-card-main").count()).toBe(1)
    const first = section.locator("li").first()
    expect(await first.locator("a").first().getAttribute("aria-label")).toBe("Solar")
    expect(await first.getByTestId("calendar-card-main").count()).toBe(1)
    await profile.close()
  })

  it("is chosen from the world's edit form too", async () => {
    const world = await createTwoCalendars()
    const page = await open(`/my/worlds/${world.id}`)
    await expect.poll(() => shown(page)).toEqual(["Lunar, main", "Solar"])

    await page.getByRole("button", { name: "Edit world" }).click()
    const dialog = page.getByRole("alertdialog")
    const field = dialog.getByTestId("world-main-calendar")
    await expect.poll(() => field.innerText()).toBe("Lunar")
    await field.click()
    await page.getByRole("option", { name: "Solar" }).click()
    await dialog.getByRole("button", { name: "Save" }).click()

    await expect.poll(() => dialog.isVisible()).toBe(false)
    await expect.poll(() => shown(page)).toEqual(["Solar, main", "Lunar"])
    await page.close()
  })

  it("is replaced by the oldest one left when it is deleted, as the dialog says", async () => {
    const world = await createTwoCalendars()
    const page = await open(`/my/worlds/${world.id}`)
    await expect.poll(() => shown(page)).toEqual(["Lunar, main", "Solar"])

    await card(page, "Lunar").getByTestId("calendar-card-menu").click()
    await page.getByTestId("calendar-card-delete").click()
    const dialog = page.getByRole("alertdialog")
    expect((await dialog.getByTestId("calendar-delete-main").innerText()).trim()).toBe(
      'This is the world\'s main calendar. "Solar" will replace it.'
    )
    await dialog.getByRole("button", { name: 'Delete "Lunar"' }).click()
    await expect.poll(() => dialog.isVisible()).toBe(false)

    await page.reload()
    await expect
      .poll(() => shown(page), { message: "a lone calendar has no badge" })
      .toEqual(["Solar"])
    await page.close()
  })

  it("changes in another open tab without a reload", async () => {
    const world = await createTwoCalendars()
    const path = `/my/worlds/${world.id}`
    let isLive = false
    const other = await open(path, gm, () => (isLive = true))
    await expect.poll(() => isLive, { timeout: 15_000 }).toBe(true)
    await expect.poll(() => shown(other)).toEqual(["Lunar, main", "Solar"])

    const page = await open(path)
    await chooseFromMenu(page, "Solar")
    await expect.poll(() => shown(other), { timeout: 10_000 }).toEqual(["Solar, main", "Lunar"])
    await Promise.all([page.close(), other.close()])
  })
})
