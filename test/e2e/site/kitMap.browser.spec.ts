import { describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"

type Page = Awaited<ReturnType<typeof createPage>>

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
)

describe("the drawing of a relationship map, in the kit", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  async function open(testId: string, options: { width?: number; hasTouch?: boolean } = {}) {
    const { width = 1440, hasTouch = false } = options
    const page = await createPage(undefined, { viewport: { width, height: 900 }, hasTouch })
    page.setDefaultTimeout(15_000)
    await page.context().addCookies([{ name: "tttools_lang", value: "en", url: url("/") }])
    await page.route("https://picsum.photos/**", (request) =>
      request.fulfill({ contentType: "image/png", body: PNG })
    )
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text())
    })
    await page.goto(url("/kit?mode=light"), { waitUntil: "hydration" })
    const map = page.getByTestId(testId)
    await map.scrollIntoViewIfNeeded()
    await map.getByTestId("map-arrow").first().waitFor()
    return { page, map, errors }
  }
  type Map = Awaited<ReturnType<typeof open>>["map"]

  const item = (map: Map, name: string) => map.getByTestId("map-item").filter({ hasText: name })
  const place = async (map: Map, name: string) => {
    const transform = await map
      .locator(".vue-flow__node")
      .filter({ hasText: name })
      .evaluate((node) => new DOMMatrix(getComputedStyle(node).transform))
    return [Math.round(transform.e), Math.round(transform.f)]
  }
  const middle = async (target: ReturnType<typeof item>) => {
    const { x, y, width, height } = (await target.boundingBox())!
    return [x + width / 2, y + height / 2] as const
  }
  async function drag(page: Page, from: readonly [number, number], to: readonly [number, number]) {
    await page.mouse.move(...from)
    await page.mouse.down()
    await page.mouse.move(...to, { steps: 8 })
    await page.mouse.up()
  }
  const arrows = async (map: Map) =>
    (await map.getByTestId("map-arrow").locator(".sr-only").allTextContents()).map((text) =>
      text.replace(/\s+/g, " ").trim()
    )

  it("moves a character by dragging it, and its arrows follow", async () => {
    const { page, map, errors } = await open("kit-map-page")
    const [x, y] = await place(map, "Captain Oana")
    const path = () =>
      map.locator('[data-id="character-3>character-2"] .vue-flow__edge-path').getAttribute("d")
    const before = await path()

    const [fromX, fromY] = await middle(item(map, "Captain Oana"))
    await drag(page, [fromX, fromY], [fromX - 60, fromY + 90])
    await expect.poll(() => place(map, "Captain Oana")).not.toEqual([x, y])
    const [movedX, movedY] = await place(map, "Captain Oana")
    expect(movedX! - x!).toBeLessThan(-40)
    expect(movedY! - y!).toBeGreaterThan(60)
    expect(await path()).not.toBe(before)
    expect(await item(map, "Captain Oana").getAttribute("aria-pressed")).toBe("false")
    expect(errors).toEqual([])
    await page.close()
  })

  it("moves a character with the arrow keys, and Delete removes nothing", async () => {
    const { page, map } = await open("kit-map-page")
    const [x, y] = await place(map, "Mira Marrow")
    await item(map, "Mira Marrow").focus()
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("Shift+ArrowDown")
    await expect.poll(() => place(map, "Mira Marrow")).toEqual([x! + 10, y! + 50])
    await page.keyboard.press("Enter")
    expect(await item(map, "Mira Marrow").getAttribute("aria-pressed")).toBe("true")

    await page.keyboard.press("Delete")
    await page.keyboard.press("Backspace")
    expect(await map.getByTestId("map-item").count()).toBe(10)
    await page.close()
  })

  it("links a character to another, to a category or to an event by dragging a +", async () => {
    const { page, map, errors } = await open("kit-map-page")
    expect(await arrows(map)).toContain("Ilse Marrow is big sister to Mira Marrow")
    const plus = map.locator(".vue-flow__node").filter({ hasText: "Oana" }).getByTestId("map-link")

    await drag(page, await middle(plus), await middle(item(map, "Joss")))
    await expect
      .poll(() => arrows(map))
      .toContain("Captain Oana is new link to Joss the Meek, keeper of the third bridge")
    await drag(page, await middle(plus), await middle(item(map, "Rebels")))
    await expect.poll(() => arrows(map)).toContain("Captain Oana is new link to Rebels")
    await drag(page, await middle(plus), await middle(item(map, "Feast")))
    await expect
      .poll(async () => (await arrows(map)).join())
      .toContain('Captain Oana, new link during "Feast of the lamplighters')
    expect(await map.getByTestId("map-item-event").first().getByTestId("map-link").count()).toBe(0)

    const nb = (await arrows(map)).length
    const [x, y] = await middle(plus)
    await drag(page, [x, y], [x + 60, y - 90])
    expect(await arrows(map)).toHaveLength(nb)
    expect(errors).toEqual([])
    await page.close()
  })

  it("asks for a link when a + is tapped, and links nothing by tapping two items", async () => {
    const { page, map } = await open("kit-map-page", { width: 375, hasTouch: true })
    const nb = (await arrows(map)).length
    const plus = (name: string) =>
      map.locator(".vue-flow__node").filter({ hasText: name }).getByTestId("map-link")
    await plus("Mira Marrow").tap()
    await expect.poll(() => item(map, "Mira Marrow").getAttribute("aria-pressed")).toBe("true")
    await map.getByRole("button", { name: "See everything" }).tap()
    await plus("Captain Oana").tap()
    await expect.poll(() => item(map, "Captain Oana").getAttribute("aria-pressed")).toBe("true")
    expect(await arrows(map)).toHaveLength(nb)
    await page.close()
  })

  it("opens at a readable size on a phone, and brings in the item the keyboard reaches", async () => {
    const { page, map } = await open("kit-map-page", { width: 375 })
    const isInside = async (name: string) => {
      const box = (await item(map, name).boundingBox())!
      const frame = (await map.boundingBox())!
      return box.x >= frame.x && box.x + box.width <= frame.x + frame.width
    }
    expect((await item(map, "Ilse Marrow").boundingBox())!.width).toBeGreaterThan(80)
    for (const name of ["Captain Oana", "Ilse Marrow"]) {
      expect(await isInside(name)).toBe(false)
      await item(map, name).focus()
      await expect.poll(() => isInside(name)).toBe(true)
    }
    expect(await map.locator(".vue-flow").evaluate((flow) => flow.scrollLeft)).toBe(0)
    await page.close()
  })

  it("zooms, and shows everything again", async () => {
    const { page, map } = await open("kit-map-page")
    const width = async () => (await item(map, "Ilse Marrow").boundingBox())!.width
    const before = await width()
    await map.getByRole("button", { name: "Zoom in" }).click()
    await expect.poll(width).toBeGreaterThan(before * 1.1)
    await map.getByRole("button", { name: "See everything" }).click()
    await expect.poll(async () => Math.round(await width())).toBe(Math.round(before))
    await page.close()
  })

  it("arranges everything, then takes it back until something moves", async () => {
    const { page, map, errors } = await open("kit-map-page")
    const before = await place(map, "Captain Oana")
    const undo = map.getByRole("button", { name: "Undo the arrangement" })

    await map.getByRole("button", { name: "Arrange" }).click()
    await expect.poll(() => place(map, "Captain Oana")).not.toEqual(before)
    const arranged = await place(map, "Captain Oana")
    await undo.click()
    await expect.poll(() => place(map, "Captain Oana")).toEqual(before)
    expect(await undo.count()).toBe(0)

    await map.getByRole("button", { name: "Arrange" }).click()
    await expect.poll(() => place(map, "Captain Oana")).toEqual(arranged)
    await item(map, "Mira Marrow").focus()
    await page.keyboard.press("ArrowRight")
    await expect.poll(() => undo.count()).toBe(0)
    expect(errors).toEqual([])
    await page.close()
  })

  it("only links to the characters and the events for visitors, and lets the page scroll", async () => {
    const { page, map, errors } = await open("kit-map-visitor-page")
    expect(await map.getByTestId("map-link").count()).toBe(0)
    expect(await map.getByTestId("map-item").count()).toBe(7)
    expect(await map.getByRole("button").count()).toBe(3)
    expect(await map.getByRole("link", { name: "Ilse Marrow" }).getAttribute("href")).toBe(
      "/characters/kit-1"
    )
    expect(await map.getByRole("link", { name: "Siege of Port-Cendre" }).getAttribute("href")).toBe(
      "/calendars/kit-tides?day=12&month=2&year=1204"
    )

    const from = await middle(item(map, "Mira Marrow"))
    const [x, y] = await place(map, "Mira Marrow")
    await drag(page, from, [from[0] + 80, from[1] + 40])
    expect(await place(map, "Mira Marrow")).toEqual([x, y])

    const scrolled = await page.evaluate(() => scrollY)
    await page.mouse.wheel(0, 200)
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(scrolled)
    expect(errors).toEqual([])
    await page.close()
  })
})
