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

type Page = Awaited<ReturnType<typeof createPage>>
type StoredCharacter = Awaited<ReturnType<typeof createCharacter>>

const MENTION_CODE = "deleteTriggerWithBackspace"

describe("characters linked in event descriptions", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let calendar: { id: number; short_id: string }
  let emptyCalendar: { id: number; short_id: string }
  let aldren: StoredCharacter
  let veil: StoredCharacter

  const link = ({ short_id, name }: StoredCharacter) =>
    `<span data-character="${short_id}">${name}</span>`

  beforeAll(async () => {
    gm = await createUser("Alma")
    const [world, emptyWorld] = await Promise.all([createWorld(gm), createWorld(gm)])
    ;[calendar, emptyCalendar, aldren, veil] = await Promise.all([
      createCalendar(world.id),
      createCalendar(emptyWorld.id),
      createCharacter(world.id, "Aldren Voss", { description: "Keeps the third bridge" }),
      createCharacter(world.id, "Veil", { hidden: true })
    ])
    await createEvent(calendar.id, "Council", today, {
      description: `<p>${link(aldren)} meets ${link(veil)}.</p>`
    })
    await createEvent(emptyCalendar.id, "Market day")
  })
  afterAll(() => deleteUser(gm))

  async function open(user: TestUser | null, path: string, width = 1440) {
    const page = await createPage(undefined, {
      viewport: { width, height: 900 },
      hasTouch: width < 768
    })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...(user?.cookies ?? []).map((cookie) => ({ ...cookie, url: url("/") }))
      ])
    const problems: string[] = []
    page.on("pageerror", (error) => problems.push(error.message))
    await page.goto(url(path), { waitUntil: "hydration" })
    return { page, problems }
  }

  const gmPage = (id: number) => `/my/calendars/${id}`
  const publicPage = () => `/calendars/${calendar.short_id}`
  const area = (page: Page) => page.getByRole("textbox", { name: "Event description" })
  const options = (page: Page) => page.getByRole("option")
  const card = (page: Page) => page.getByTestId("character-mention-card")
  const openEvent = (page: Page, title: string) =>
    page.locator("button.event-button", { hasText: title }).first().click()

  async function type(page: Page, text: string) {
    await area(page).click()
    await page.keyboard.press("Control+End")
    await page.keyboard.type(text)
  }

  async function descriptionOf(title: string): Promise<string> {
    const { data } = await admin
      .from("calendar_events")
      .select("description")
      .eq("calendar_id", calendar.id)
      .eq("title", title)
      .single()
      .throwOnError()
    return data.description
  }

  it("are chosen after an @, then open their card and their page", async () => {
    const { page, problems } = await open(gm, gmPage(calendar.id))
    await page.getByRole("button", { name: "New event" }).click()
    await page.locator("#new-event-title").fill("Feast")
    await type(page, "With @ald")
    await options(page).filter({ hasText: "Aldren Voss" }).waitFor()
    await page.keyboard.press("Enter")
    await page.keyboard.type("and @veil")
    await page.getByText("Visitors read the name, without a link to the page.").waitFor()
    await page.keyboard.press("Enter")
    await page.getByRole("button", { name: "Save" }).click()
    await page.locator("#new-event-title").waitFor({ state: "detached" })
    expect(await descriptionOf("Feast")).toBe(`<p>With ${link(aldren)} and ${link(veil)} </p>`)

    await openEvent(page, "Feast")
    const links = page.locator(".event-popover a.character-mention")
    await expect.poll(() => links.allInnerTexts()).toEqual(["Aldren Voss", "Veil"])
    await links.first().hover()
    await expect.poll(() => card(page).innerText()).toContain("Keeps the third bridge")
    await page.keyboard.press("Escape")
    await card(page).waitFor({ state: "detached" })
    expect(await links.count()).toBe(2)

    await links.last().click()
    await page.waitForURL(url(`/my/characters/${veil.id}`))
    expect(problems).toEqual([])
    await page.close()
  })

  it("lead visitors to the public page, without a sign of the private ones", async () => {
    const { page, problems } = await open(null, publicPage())
    await openEvent(page, "Council")
    const links = page.locator(".event-popover a.character-mention")
    await links.first().waitFor()
    expect(await links.allInnerTexts()).toEqual(["Aldren Voss"])
    expect(await page.locator(".event-popover").innerText()).toContain("Aldren Voss meets Veil.")
    expect(await (await fetch(publicPage())).text()).not.toContain(veil.short_id)

    await links.first().click()
    await page.waitForURL(url(`/characters/${aldren.short_id}`))
    expect(problems).toEqual([])
    await page.close()
  })

  it("open their card with a first tap, and their page with a second one", async () => {
    const { page, problems } = await open(null, publicPage(), 375)
    await page.locator("button.event-button", { hasText: "Council" }).first().tap()
    const mention = page.locator(".event-popover a.character-mention")
    await mention.tap()
    await card(page).getByRole("link", { name: "See the character" }).waitFor()
    expect(page.url()).toBe(url(publicPage()))

    await mention.tap()
    await page.waitForURL(url(`/characters/${aldren.short_id}`))
    expect(problems).toEqual([])
    await page.close()
  })

  const clickDay = (page: Page) =>
    page.getByTestId("day-create-overlay").nth(16).dispatchEvent("click")
  const forms: [string, number, () => string, (page: Page) => Promise<void>][] = [
    ["from a day", 1440, () => gmPage(calendar.id), clickDay],
    ["from a day on a phone", 375, () => gmPage(calendar.id), clickDay],
    [
      "from the New event button",
      1440,
      () => gmPage(calendar.id),
      (page) => page.getByRole("button", { name: "New event" }).click()
    ],
    [
      "on an event",
      1440,
      () => `${gmPage(calendar.id)}/events`,
      (page) =>
        page
          .getByTestId("event-row")
          .filter({ hasText: "Council" })
          .getByTestId("event-row-edit")
          .click()
    ]
  ]

  it.each(forms)(
    "leave the form opened %s open while one is chosen",
    async (_, width, path, openForm) => {
      const { page, problems } = await open(gm, path(), width)
      await openForm(page)
      await type(page, " @")
      await options(page).first().waitFor()
      await page.keyboard.press("Escape")
      await options(page).first().waitFor({ state: "detached" })
      expect(await area(page).isVisible()).toBe(true)

      await page.getByTestId("editor-mention").click()
      await options(page).filter({ hasText: "Aldren Voss" }).click()
      await options(page).first().waitFor({ state: "detached" })
      expect(await area(page).locator("[data-character]").last().innerText()).toBe("Aldren Voss")
      expect(await area(page).evaluate((element) => element === document.activeElement)).toBe(true)

      await page.keyboard.press("Escape")
      await area(page).waitFor({ state: "detached" })
      expect(problems).toEqual([])
      await page.close()
    }
  )

  it("stay in a description saved without touching it, and follow a new name", async () => {
    const renamed = await createCharacter(
      (await admin.from("calendars").select("world_id").eq("id", calendar.id).single()).data!
        .world_id,
      "Ilse"
    )
    const description = `<p>For ${link(renamed)}, gone with ${link({ ...veil, short_id: "nobody-here" })}.</p>`
    await createEvent(calendar.id, "Farewell", today, { description })
    await admin.from("characters").update({ name: "Ilse the Grey" }).eq("id", renamed.id)

    const { page } = await open(gm, `${gmPage(calendar.id)}/events`)
    const edit = () =>
      page.getByTestId("event-row").filter({ hasText: "Farewell" }).getByTestId("event-row-edit")
    const save = async () => {
      await page.getByRole("button", { name: "Save" }).click()
      await area(page).waitFor({ state: "detached" })
    }
    await edit().click()
    await expect.poll(() => area(page).innerText()).toBe("For Ilse the Grey, gone with Veil.")
    await page.locator("#new-event-location").fill("The old quay")
    await save()
    expect(await descriptionOf("Farewell")).toBe(description)

    await edit().click()
    await type(page, " Soon.")
    await save()
    expect(await descriptionOf("Farewell")).toBe(
      description.replace("Ilse", "Ilse the Grey").replace("</p>", " Soon.</p>")
    )
    await page.close()
  })

  it.each([
    ["never load their code in a world without characters", () => emptyCalendar.id, false],
    ["load their code ahead in a world with some", () => calendar.id, true]
  ])("%s", async (_, id, hasCharacters) => {
    const { page } = await open(gm, "/privacy")
    const scripts: Promise<string>[] = []
    const requested: string[] = []
    page.on("request", (request) => requested.push(request.url()))
    page.on("response", (response) => {
      if (response.request().resourceType() === "script" || /\.js($|\?)/.test(response.url())) {
        scripts.push(response.text().catch(() => ""))
      }
    })
    const hasMentionCode = async () =>
      (await Promise.all(scripts)).some((script) => script.includes(MENTION_CODE))

    await page.goto(url(gmPage(id())), { waitUntil: "networkidle" })
    await expect.poll(hasMentionCode).toBe(hasCharacters)

    await page.getByRole("button", { name: "New event" }).click()
    await area(page).waitFor()
    await page.waitForLoadState("networkidle")
    expect(await hasMentionCode()).toBe(hasCharacters)
    expect(await page.getByTestId("editor-mention").count()).toBe(hasCharacters ? 1 : 0)
    expect(await page.getByText("Type @ to link a character.").count()).toBe(hasCharacters ? 1 : 0)
    expect(requested.filter((address) => address.includes("/api/characters/"))).toEqual([])
    await page.close()
  })
})
