import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, fetch, setup, url } from "@nuxt/test-utils/e2e"
import {
  createCalendar,
  createCharacter,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  today,
  type TestUser
} from "../helpers/supabase"

describe("characters' dates on a calendar", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let calendar: { id: number; short_id: string }

  beforeAll(async () => {
    gm = await createUser("Alma")
    const world = await createWorld(gm)
    calendar = await createCalendar(world.id)
    const born = (name: string, age: number, extra: object = {}) =>
      createCharacter(world.id, name, {
        calendar_id: calendar.id,
        birth: { ...today, year: today.year - age },
        ...extra
      })
    await createEvent(calendar.id, "Harvest fair")
    await born("Ysolde Marrow", 34)
    await born("Veil", 40, { hidden: true })
    for (const age of [1, 2, 3, 4, 5, 6]) await born(`Triplet ${age}`, age)
    await createCharacter(world.id, "Hask", {
      calendar_id: calendar.id,
      death: { ...today, day: 20 }
    })
  })
  afterAll(() => deleteUser(gm))

  async function open(user: TestUser | null, width: number) {
    const page = await createPage(undefined, { viewport: { width, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...(user?.cookies ?? []).map((cookie) => ({ ...cookie, url: url("/") }))
      ])
    const problems: string[] = []
    page.on("pageerror", (error) => problems.push(error.message))
    page.on("console", (message) => {
      if (/hydration/i.test(message.text())) problems.push(message.text())
    })
    const path = user ? `/my/calendars/${calendar.id}` : `/calendars/${calendar.short_id}`
    await page.goto(url(path), { waitUntil: "hydration" })
    return { page, problems }
  }

  it.each([1440, 375])("show in their day, and in its full list, at %ipx", async (width) => {
    const { page, problems } = await open(gm, width)

    await page.getByRole("button", { name: "Hask, death" }).waitFor()
    await page.getByRole("button", { name: /\d+ others/ }).click()
    const list = page.getByRole("dialog")
    await list.getByRole("button", { name: "Triplet 6, 6" }).waitFor()
    expect(await list.getByRole("button").allInnerTexts()).toEqual([
      "Harvest fair",
      ...["Ysolde Marrow, 34", "Veil, 40"].map((name) => expect.stringContaining(name)),
      ...[1, 2, 3, 4, 5, 6].map((age) => expect.stringContaining(`Triplet ${age}, ${age}`))
    ])
    await list.getByRole("button", { name: "Birthday Ysolde Marrow, 34", exact: true }).waitFor()

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    ).toBeLessThanOrEqual(0)
    expect(problems).toEqual([])
    await page.close()
  })

  it("leave a private character out for visitors", async () => {
    const { page, problems } = await open(null, 1440)
    await page.getByRole("button", { name: "Hask, death" }).waitFor()
    await page.getByRole("button", { name: /\d+ others/ }).click()
    await page.getByRole("dialog").getByRole("button", { name: "Ysolde Marrow, 34" }).waitFor()
    expect(await page.content()).not.toContain("Veil")
    expect(problems).toEqual([])
    await page.close()
  })

  it.each([1440, 375])("open a card that leads to the character, at %ipx", async (width) => {
    const { page, problems } = await open(gm, width)
    const tile = page.getByRole("button", { name: "Hask, death" })
    const card = page.getByRole("dialog", { name: "Hask" })

    await tile.focus()
    await page.keyboard.press("Enter")
    await card.getByText("Death", { exact: true }).waitFor()
    const box = (await card.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)

    await page.keyboard.press("Escape")
    await card.waitFor({ state: "detached" })
    expect(await tile.evaluate((button) => button === document.activeElement)).toBe(true)

    await tile.click()
    await card.getByRole("link", { name: "See the character" }).click()
    await page.waitForURL(/\/my\/characters\/\d+$/)
    await page.getByRole("heading", { name: "Hask" }).waitFor()
    expect(problems).toEqual([])
    await page.close()
  })

  it("open in place of an event's details, and from the list of a full day", async () => {
    const { page, problems } = await open(gm, 1440)
    const hask = page.getByRole("dialog", { name: "Hask" })

    await page.getByRole("button", { name: "Harvest fair" }).click()
    await page.getByRole("button", { name: "Event actions" }).waitFor()
    await page.getByRole("button", { name: "Hask, death" }).click()
    await hask.waitFor()
    expect(await page.getByRole("button", { name: "Event actions" }).count()).toBe(0)
    await page.keyboard.press("Escape")

    await page.getByRole("button", { name: /\d+ others/ }).click()
    await page.getByRole("button", { name: "Triplet 6, 6" }).click()
    const card = page.getByRole("dialog", { name: "Triplet 6" })
    await card.getByRole("button", { name: "Go to the birth" }).click()
    await page.getByRole("button", { name: "Triplet 6, birth" }).waitFor()
    await card.waitFor({ state: "detached" })
    expect(problems).toEqual([])
    await page.close()
  })

  it.each([1440, 375])("keep the choice made in the options, at %ipx", async (width) => {
    const { page, problems } = await open(null, width)
    const death = page.getByRole("button", { name: "Hask, death" })
    const birthday = page.getByRole("button", { name: "Ysolde Marrow, 34" })
    const choose = async (name: string) => {
      await page.getByTestId("calendar-options").click()
      await page.getByRole("button", { name, exact: true }).click()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      ).toBeLessThanOrEqual(0)
      await page.keyboard.press("Escape")
    }

    await birthday.waitFor()
    await choose("Births and deaths")
    await birthday.waitFor({ state: "detached" })
    await page.goto(page.url(), { waitUntil: "hydration" })
    await death.waitFor()
    expect(await birthday.count()).toBe(0)

    await choose("None")
    await death.waitFor({ state: "detached" })
    await page.goto(page.url(), { waitUntil: "hydration" })
    await page.getByRole("button", { name: "Harvest fair" }).waitFor()
    expect(await page.getByTestId("character-date").count()).toBe(0)
    expect(problems).toEqual([])
    await page.close()
  })

  it("follow the choice in the page the server sends", async () => {
    const kinds = async (choice?: string) => {
      const cookie = encodeURIComponent(JSON.stringify([[calendar.id, choice]]))
      const response = await fetch(`/calendars/${calendar.short_id}`, {
        headers: { cookie: `tttools_character_dates=${choice ? cookie : ""}` }
      })
      const html = await response.text()
      expect(html).toContain("Harvest fair")
      return new Set([...html.matchAll(/data-kind="(\w+)"/g)].map(([, kind]) => kind))
    }
    expect(await kinds()).toEqual(new Set(["birthday", "death"]))
    expect(await kinds("lifespan")).toEqual(new Set(["death"]))
    expect(await kinds("none")).toEqual(new Set())
  })

  it("lead visitors to the public page", async () => {
    const { page } = await open(null, 1440)
    await page.getByRole("button", { name: "Hask, death" }).click()
    await page.getByRole("link", { name: "See the character" }).click()
    await page.waitForURL(/\/characters\/[^/]+$/)
    await page.getByRole("heading", { name: "Hask" }).waitFor()
    await page.close()
  })
})
