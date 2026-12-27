import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, fetch, setup, url } from "@nuxt/test-utils/e2e"
import {
  admin,
  createCalendar,
  createCharacter,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  today,
  type TestUser
} from "../helpers/supabase"
import { openCalendarOptions } from "../helpers/calendarOptions"

describe("characters' dates on a calendar", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let moderator: TestUser
  let calendar: { id: number; short_id: string }

  beforeAll(async () => {
    ;[gm, moderator] = await Promise.all([createUser("Alma"), createUser("Moderator", "moderator")])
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
  afterAll(() => Promise.all([gm, moderator].map(deleteUser)))

  async function open(
    user: TestUser | null,
    width: number,
    path = user ? `/my/calendars/${calendar.id}` : `/calendars/${calendar.short_id}`
  ) {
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

  it.each([1440, 375])("follow a character from its first save on, at %ipx", async (width) => {
    const world = await createWorld(gm)
    const { id } = await createCalendar(world.id)
    const { page, problems } = await open(gm, width, `/my/worlds/${world.id}`)
    const tiles = page.getByTestId("character-date")
    const pick = async (field: "birth" | "death", day: number, year: number) => {
      await page.getByTestId(`character-${field}`).getByRole("button").first().click()
      await page.getByTestId("date-year").fill(String(year))
      await page.getByRole("button", { name: String(day), exact: true }).click()
      await page.keyboard.press("Escape")
      await page.getByTestId("date-year").waitFor({ state: "detached" })
    }
    const toCalendar = async () => {
      await page.locator(`a[href$="/my/calendars/${id}"]`).first().click()
      await page.waitForURL(`**/my/calendars/${id}`)
      await page.getByTestId("subnav-date").waitFor()
    }

    await page.getByTestId("character-new").getByRole("button").click()
    await page.getByTestId("character-name").fill("Bram")
    await pick("birth", 12, 3)
    await pick("death", 17, 5)
    await page.getByTestId("character-save").click()
    await page.waitForURL("**/my/characters/*")
    const characterPath = new URL(page.url()).pathname

    await toCalendar()
    await page.getByRole("button", { name: "Bram, death" }).waitFor()
    expect(await tiles.evaluateAll((all) => all.map((tile) => tile.dataset.kind))).toEqual([
      "birthday",
      "death"
    ])
    await page.getByTestId("subnav-prev-event").click()
    await page.getByRole("button", { name: "Bram, birth" }).waitFor()
    expect(await page.getByTestId("subnav-date").textContent()).toContain("Secundo 3")

    await page.goto(url(characterPath), { waitUntil: "hydration" })
    await page.getByTestId("character-edit").click()
    await page.getByTestId("character-name").fill("Old Bram")
    await page.getByTestId("character-death").getByRole("button", { name: "Clear" }).click()
    await page.getByTestId("character-save").click()
    await page.getByRole("heading", { level: 1, name: "Old Bram" }).waitFor()
    await toCalendar()
    await page.getByRole("button", { name: "Old Bram, 2" }).waitFor()
    expect(await tiles.count()).toBe(1)

    const { count } = await admin
      .from("calendar_events")
      .select("id", { count: "exact", head: true })
      .eq("calendar_id", id)
    expect(count).toBe(0)

    await page.goto(url(characterPath), { waitUntil: "hydration" })
    await page.getByTestId("character-delete").click()
    await page.getByTestId("character-delete-confirm").click()
    await page.waitForURL(`**/my/worlds/${world.id}`)
    await toCalendar()
    expect(await tiles.count()).toBe(0)
    expect(problems).toEqual([])
    await page.close()
  })

  it("keep the GM's secrets out of the page others get, as the guest preview shows", async () => {
    const world = await createWorld(gm)
    const secrets = await createCalendar(world.id)
    const add = (name: string, extra: object) =>
      createCharacter(world.id, name, { calendar_id: secrets.id, ...extra })
    const [mortal, foundling, distant] = await Promise.all([
      add("Mortal", { birth: { day: 3, month: 1, year: 2 } }),
      add("Foundling", { death: { day: 22, month: 1, year: 5 } }),
      add("Distant", { birth: { day: 5, month: 1, year: 1 } }),
      add("Secret spy", { hidden: true, birth: { day: 4, month: 1, year: 5 } }),
      add("Secret insult", {
        birth: { day: 7, month: 1, year: 5 },
        moderation_hidden_at: new Date().toISOString()
      })
    ])
    const { error } = await admin.from("character_hidden_dates").insert([
      { character_id: mortal.id, birth: null, death: { day: 20, month: 1, year: 5 } },
      { character_id: foundling.id, birth: { day: 6, month: 1, year: 3 }, death: null },
      { character_id: distant.id, birth: null, death: { day: 1, month: 0, year: 987654 } }
    ])
    expect(error).toBeNull()

    const publicPath = `/calendars/${secrets.short_id}`
    const everyMonth = async (page: Awaited<ReturnType<typeof open>>["page"]) => {
      const seen: string[][] = []
      for (const move of [null, "future-far"]) {
        if (move) {
          const before = await page.getByTestId("subnav-date").textContent()
          await page.getByTestId(`subnav-${move}`).click()
          await expect.poll(() => page.getByTestId("subnav-date").textContent()).not.toBe(before)
        }
        seen.push((await page.getByTestId("character-date").allInnerTexts()).map((s) => s.trim()))
      }
      return seen.map((texts) => texts.map((text) => text.replace(/\s+/g, " ")).sort())
    }
    const asVisitors = [
      ["Birthday Distant, 4", "Birthday Mortal, 3", "Foundling, death"],
      ["Birthday Distant, 5", "Birthday Mortal, 4"]
    ]

    for (const user of [null, moderator]) {
      const { page, problems } = await open(user, 1440, publicPath)
      expect(await everyMonth(page)).toEqual(asVisitors)
      const html = await (
        await fetch(publicPath, {
          headers: { cookie: (user?.cookies ?? []).map((c) => `${c.name}=${c.value}`).join("; ") }
        })
      ).text()
      for (const source of [html, await page.content()]) {
        expect(source).toContain("Foundling")
        expect(source).not.toMatch(/Secret (spy|insult)|987654|hidden_?(birth|death|dates)/i)
      }
      expect(problems).toEqual([])
      await page.close()
    }

    const { page, problems } = await open(gm, 1440, `/my/calendars/${secrets.id}`)
    const own = (await everyMonth(page))[0]!
    for (const secret of ["Mortal, death", "Birthday Foundling, 2", "Secret spy, birth"]) {
      expect(own).toContain(secret)
    }
    expect(own.join()).toContain("Secret insult")

    await page.getByTestId("subnav-past-far").click()
    const dialog = await openCalendarOptions(page)
    await dialog.getByTestId("options-guest-preview").click()
    await page.keyboard.press("Escape")
    await dialog.waitFor({ state: "detached" })
    expect(await everyMonth(page)).toEqual(asVisitors)
    expect(problems).toEqual([])
    await page.close()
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
