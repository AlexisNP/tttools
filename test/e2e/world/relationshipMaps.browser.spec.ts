import { readFile } from "node:fs/promises"
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import { violations } from "../helpers/a11y"
import {
  admin,
  createCalendar,
  createCharacter,
  createCharacterCategory,
  createEvent,
  createRelationship,
  createRelationshipMap,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
)

type Page = Awaited<ReturnType<typeof createPage>>

describe("relationship maps", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  beforeAll(async () => {
    gm = await createUser("Map GM")
  })
  afterAll(() => deleteUser(gm))

  async function open(user: TestUser | null, width: number, to: string) {
    const page = await createPage(undefined, {
      viewport: { width, height: 900 },
      hasTouch: width < 768
    })
    page.setDefaultTimeout(15_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...(user?.cookies ?? []).map((cookie) => ({ ...cookie, url: url("/") }))
      ])
    await page.goto(url(to), { waitUntil: "hydration" })
    return page
  }

  const item = (page: Page, name: string) => page.getByTestId("map-item").filter({ hasText: name })
  const node = (page: Page, name: string) =>
    page.locator(".vue-flow__node").filter({ hasText: name })
  const plus = (page: Page, name: string) => node(page, name).getByTestId("map-link")
  const place = (page: Page, name: string) =>
    node(page, name).evaluate((element) => {
      const { e, f } = new DOMMatrix(getComputedStyle(element).transform)
      return [Math.round(e), Math.round(f)]
    })
  const middle = async (target: ReturnType<typeof item>) => {
    const { x, y, width, height } = (await target.boundingBox())!
    return [x + width / 2, y + height / 2] as const
  }
  async function drag(page: Page, from: ReturnType<typeof item>, to: ReturnType<typeof item>) {
    const [start, end] = [await middle(from), await middle(to)]
    await page.mouse.move(...start)
    await page.mouse.down()
    await page.mouse.move(...end, { steps: 8 })
    await page.mouse.up()
  }
  const arrows = async (page: Page) =>
    (await page.getByTestId("map-arrow").locator(".sr-only").allTextContents())
      .map((text) => text.replace(/\s+/g, " ").trim())
      .sort()
  const saved = (page: Page) =>
    expect
      .poll(async () => (await page.getByTestId("map-saving").textContent())!.trim())
      .toBe("Saved")
  const fits = async (page: Page) =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    ).toBeLessThanOrEqual(0)

  async function name(page: Page, relationship: string, isHidden = false) {
    const form = page.getByTestId("character-relationship-form")
    await form.getByTestId("character-relationship-field").fill(relationship)
    if (isHidden) await form.getByTestId("character-relationship-hidden").click()
    await form.getByTestId("character-relationship-save").click()
    await form.waitFor({ state: "detached" })
  }

  it.each([1440, 375])("goes from an empty map to a shared one at %ipx", async (width) => {
    const isPhone = width < 768
    const world = await createWorld(gm)
    const [ilse, mira] = await Promise.all([
      createCharacter(world.id, "Ilse Marrow"),
      createCharacter(world.id, "Mira Marrow"),
      createCharacterCategory(world.id, "rebels")
    ])

    const page = await open(gm, width, `/my/worlds/${world.id}`)
    await page.getByTestId("map-new").click()
    await page.getByTestId("map-form-name").fill("Crew and rivals")
    await page.getByTestId("map-form-save").click()
    await page.waitForURL("**/my/maps/*")
    const id = Number(new URL(page.url()).pathname.split("/").at(-1))

    await page.getByTestId("map-empty-add").click()
    for (const target of ["Ilse", "Mira", "Rebels"]) {
      await page.getByTestId("map-add-option").filter({ hasText: target }).click()
    }
    await page.getByTestId("map-add-submit").click()
    await expect.poll(() => page.getByTestId("map-item").count()).toBe(3)
    await saved(page)
    await fits(page)

    if (isPhone) {
      await page.getByTestId("map-fit").tap()
      await plus(page, "Ilse Marrow").tap()
      const options = page.getByTestId("character-relationship-option")
      await expect.poll(() => options.count()).toBe(2)
      await options.filter({ hasText: "Mira" }).click()
      await name(page, "little sister")
      await expect.poll(() => arrows(page)).toEqual(["Mira Marrow is little sister to Ilse Marrow"])
      await page.getByTestId("character-relationship-add").tap()
      await options.filter({ hasText: "Rebels" }).click()
      await name(page, "traitor", true)
      await expect.poll(() => arrows(page)).toHaveLength(2)
    } else {
      await drag(page, plus(page, "Ilse Marrow"), item(page, "Mira Marrow"))
      await name(page, "big sister")
      await expect.poll(() => arrows(page)).toEqual(["Ilse Marrow is big sister to Mira Marrow"])
      await drag(page, plus(page, "Ilse Marrow"), item(page, "Rebels"))
      await name(page, "traitor", true)
      await expect.poll(() => arrows(page)).toHaveLength(2)
      await item(page, "Ilse Marrow").click()
    }
    const { data: stored } = await admin
      .from("character_relationships")
      .select("name, hidden, character_id, target_character_id")
      .in("character_id", [ilse.id, mira.id])
      .order("id")
    expect(stored).toEqual([
      isPhone
        ? {
            name: "little sister",
            hidden: false,
            character_id: ilse.id,
            target_character_id: mira.id
          }
        : {
            name: "big sister",
            hidden: false,
            character_id: mira.id,
            target_character_id: ilse.id
          },
      { name: "traitor", hidden: true, character_id: ilse.id, target_character_id: null }
    ])

    await page.getByTestId("map-panel").waitFor()
    expect(await violations(page)).toEqual([])
    await fits(page)
    await page.getByTestId("map-panel-close").click()

    const [x, y] = await place(page, "Mira Marrow")
    await item(page, "Mira Marrow").focus()
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("Shift+ArrowDown")
    await saved(page)
    const before = await arrows(page)
    await page.goto(page.url(), { waitUntil: "hydration" })
    await expect.poll(() => arrows(page)).toEqual(before)
    expect(await place(page, "Mira Marrow")).toEqual([x! + 10, y! + 50])

    const { data: map } = await admin
      .from("relationship_maps")
      .select("short_id")
      .eq("id", id)
      .single()
    const link = `/maps/${map!.short_id}`
    const visitor = await open(null, width, link)
    await visitor.getByRole("heading", { name: "Map not found" }).waitFor()

    if (isPhone) await page.getByTestId("map-menu").tap()
    await page.getByTestId(isPhone ? "map-menu-details" : "map-details").click()
    await page.getByTestId("map-form-hidden").click()
    await page.getByTestId("map-form-save").click()
    await expect
      .poll(async () => (await page.getByTestId("map-status").textContent())!.trim())
      .toBe("Public")

    await visitor.goto(url(link), { waitUntil: "hydration" })
    await expect
      .poll(() => arrows(visitor))
      .toEqual([
        isPhone
          ? "Mira Marrow is little sister to Ilse Marrow"
          : "Ilse Marrow is big sister to Mira Marrow"
      ])
    expect(await visitor.content()).not.toContain("traitor")
    expect(await (await fetch(url(link))).text()).not.toContain("traitor")
    expect(await violations(visitor)).toEqual([])
    await fits(visitor)

    if (isPhone) await page.getByTestId("map-menu").tap()
    await page.getByTestId(isPhone ? "map-menu-delete" : "map-delete").click()
    await page.getByTestId("character-delete-confirm").click()
    await page.waitForURL(`**/my/worlds/${world.id}`)
    await visitor.reload()
    await visitor.getByRole("heading", { name: "Map not found" }).waitFor()
    await Promise.all([page.close(), visitor.close()])
  })

  it.each([1440, 375])(
    "adds an event to the map and links a character to it at %ipx",
    async (width) => {
      const isPhone = width < 768
      const world = await createWorld(gm)
      const [tides, elves] = await Promise.all([createCalendar(world.id), createCalendar(world.id)])
      const ilse = await createCharacter(world.id, "Ilse Marrow")
      await Promise.all([
        createEvent(tides.id, "Siège de Port-Cendre"),
        createEvent(tides.id, "Market day of the salt merchants along the northern quay"),
        createEvent(elves.id, "Portes closes", undefined, { hidden: true })
      ])
      const map = await createRelationshipMap(world.id, "Crew", [{ characterId: ilse.id }])
      const page = await open(gm, width, `/my/maps/${map.id}`)

      await page.getByTestId("map-add").click()
      await page.getByTestId("map-add-tab-events").click()
      const options = page.getByTestId("map-add-option")
      await expect.poll(() => options.count()).toBe(3)
      expect(await page.getByTestId("map-add-calendar").count()).toBe(2)
      const fit = (rows: Element[]) => rows.every((row) => row.scrollWidth <= row.clientWidth)
      expect(await options.evaluateAll(fit)).toBe(true)
      await page.getByTestId("map-add-search").fill("PORT")
      await expect.poll(() => options.count()).toBe(2)
      expect(await violations(page, '[role="alertdialog"]')).toEqual([])
      await fits(page)
      await options.filter({ hasText: "Siège" }).click()
      await page.getByTestId("map-add-submit").click()
      await expect.poll(() => page.getByTestId("map-item").count()).toBe(2)
      await saved(page)

      if (isPhone) {
        await page.getByTestId("map-fit").tap()
        await plus(page, "Ilse Marrow").tap()
        const events = page.getByTestId("character-relationship-option")
        await expect.poll(() => events.count()).toBe(1)
        expect(await violations(page, '[role="alertdialog"]')).toEqual([])
        await events.click()
      } else await drag(page, plus(page, "Ilse Marrow"), item(page, "Siège"))
      await page.getByText('During "Siège de Port-Cendre", Ilse Marrow is').waitFor()
      await name(page, "strategist")
      const expected = ['Ilse Marrow, strategist during "Siège de Port-Cendre"']
      await expect.poll(() => arrows(page)).toEqual(expected)
      await page.goto(page.url(), { waitUntil: "hydration" })
      await expect.poll(() => arrows(page)).toEqual(expected)
      await page.close()
    }
  )

  it.each([1440, 375])("arranges the map and takes it back at %ipx", async (width) => {
    const world = await createWorld(gm)
    const names = ["Ilse", "Mira", "Joss", "Oana", "Grey"]
    const people = []
    for (const person of names) people.push(await createCharacter(world.id, person))
    const [ilse, mira, joss, oana] = people
    const calendar = await createCalendar(world.id)
    const siege = await createEvent(calendar.id, "Siege of Port-Cendre")
    await createRelationship(ilse!.id, { characterId: mira!.id }, "sister")
    await createRelationship(ilse!.id, { characterId: joss!.id }, "supplier")
    await createRelationship(oana!.id, { eventId: siege.id }, "strategist")
    await createRelationship(mira!.id, { eventId: siege.id }, "witness")
    const map = await createRelationshipMap(world.id, "Crew")
    const places = async (page: Page): Promise<Record<string, number[]>> =>
      Object.fromEntries(
        await Promise.all(names.map(async (person) => [person, await place(page, person)]))
      )
    const overlaps = (page: Page) =>
      page.getByTestId("map-item").evaluateAll((items) => {
        const boxes = items.map((element) => element.getBoundingClientRect())
        return boxes.filter((a, index) =>
          boxes
            .slice(index + 1)
            .some(
              (b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
            )
        ).length
      })

    const page = await open(gm, width, `/my/maps/${map.id}`)
    await page.getByTestId("map-empty-add").click()
    const options = page.getByTestId("map-add-option")
    await expect.poll(() => options.count()).toBe(5)
    for (const person of names) await options.filter({ hasText: person }).click()
    await page.getByTestId("map-add-tab-events").click()
    await options.filter({ hasText: "Siege" }).click()
    await page.getByTestId("map-add-submit").click()
    await expect.poll(() => arrows(page)).toHaveLength(4)
    await expect
      .poll(async () => new Set(Object.values(await places(page)).map(([, y]) => y)).size)
      .toBeGreaterThan(2)
    await saved(page)
    expect(await overlaps(page)).toBe(0)
    expect(await page.getByTestId("map-arrange-undo").count()).toBe(0)
    expect(await page.getByTestId("map-hint").isVisible()).toBe(width > 768)
    const arranged = await places(page)

    await item(page, "Grey").focus()
    for (let step = 0; step < 3; step++) await page.keyboard.press("Shift+ArrowDown")
    await expect.poll(async () => (await places(page)).Grey).not.toEqual(arranged.Grey)
    const byHand = await places(page)

    await page.getByTestId("map-arrange").click()
    await expect.poll(() => places(page)).toEqual(arranged)
    await page.getByTestId("map-arrange-undo").waitFor()
    expect(await page.getByTestId("map-hint").count()).toBe(0)
    expect(await violations(page)).toEqual([])
    await fits(page)
    await page.getByTestId("map-arrange-undo").click()
    await expect.poll(() => places(page)).toEqual(byHand)
    expect(await page.getByTestId("map-arrange-undo").count()).toBe(0)
    expect(
      await page.getByTestId("map-arrange").evaluate((button) => button === document.activeElement)
    ).toBe(true)

    await page.getByTestId("map-arrange").click()
    await expect.poll(() => places(page)).toEqual(arranged)
    await saved(page)
    await page.goto(page.url(), { waitUntil: "hydration" })
    await expect.poll(() => places(page)).toEqual(arranged)
    expect(await page.getByTestId("map-arrange-undo").count()).toBe(0)
    await page.close()
  })

  it.each([1440, 375])("colours an arrow from the map's panel at %ipx", async (width) => {
    const world = await createWorld(gm)
    const ilse = await createCharacter(world.id, "Ilse Marrow")
    const mira = await createCharacter(world.id, "Mira Marrow")
    const sister = await createRelationship(ilse.id, { characterId: mira.id }, "sister")
    const map = await createRelationshipMap(world.id, "Crew", [
      { characterId: ilse.id },
      { characterId: mira.id }
    ])
    const page = await open(gm, width, `/my/maps/${map.id}`)
    const inks = (from: Page) =>
      from.getByTestId("map-canvas").evaluate((drawing) => {
        const line = drawing.querySelector(".vue-flow__edge-path")!
        const name = drawing.querySelector('[data-testid="map-arrow"] li')!
        return [getComputedStyle(line).stroke, getComputedStyle(name).color]
      })
    const choose = async (color: string) => {
      await page.getByTestId("character-relationship-menu").click()
      await page.getByTestId("character-relationship-edit").click()
      const form = page.getByTestId("character-relationship-form")
      await form.getByLabel("Colour on maps").click()
      await page.getByRole("option", { name: color, exact: true }).click()
      await expect.poll(() => page.getByRole("option").count()).toBe(0)
      expect(await violations(page, '[role="alertdialog"]')).toEqual([])
      await fits(page)
      await form.getByTestId("character-relationship-save").click()
      await form.waitFor({ state: "detached" })
    }
    const stored = async () =>
      (await admin.from("character_relationships").select("color").eq("id", sister.id).single())
        .data!.color

    await page.getByTestId("map-arrow").waitFor()
    const plain = await inks(page)
    await item(page, "Ilse Marrow").click()
    await choose("Red")
    await expect.poll(() => inks(page)).not.toEqual(plain)
    const [line, text] = await inks(page)
    expect(line).toBe(text)
    expect(await stored()).toBe("red")

    const visitor = await open(null, width, `/maps/${map.short_id}`)
    await visitor.getByTestId("map-arrow").waitFor()
    expect(await inks(visitor)).toEqual([line, text])
    expect(await violations(visitor)).toEqual([])
    await visitor.close()

    await choose("No colour")
    await expect.poll(() => inks(page)).toEqual(plain)
    expect(await stored()).toBeNull()
    await page.close()
  })

  it.each([1440, 375])("downloads the map as an image at %ipx", async (width) => {
    const isPhone = width < 768
    const world = await createWorld(gm)
    const ilse = await createCharacter(world.id, "Ilse Marrow")
    const mira = await createCharacter(world.id, "Mira Marrow")
    const grey = await createCharacter(world.id, "Secret Grey", { hidden: true })
    const forgers = await createCharacterCategory(world.id, "Secret forgers", { hidden: true })
    const calendar = await createCalendar(world.id)
    const siege = await createEvent(calendar.id, "Siege of Port-Cendre")
    const ambush = await createEvent(calendar.id, "Secret ambush", undefined, { hidden: true })
    const portrait = `${ilse.id}/portrait.png`
    const { error } = await admin.storage
      .from("character-portraits")
      .upload(portrait, new Blob([PNG], { type: "image/png" }))
    expect(error).toBeNull()
    await admin.from("characters").update({ portrait_path: portrait }).eq("id", ilse.id)
    await createRelationship(mira.id, { characterId: ilse.id }, "sister", { color: "red" })
    await createRelationship(ilse.id, { characterId: mira.id }, "Secret rival", { hidden: true })
    await createRelationship(mira.id, { characterId: grey.id }, "Secret mentor")
    await createRelationship(mira.id, { eventId: siege.id }, "witness")
    const map = await createRelationshipMap(world.id, "Crew and rivals", [
      { characterId: ilse.id },
      { characterId: mira.id },
      { characterId: grey.id },
      { categoryId: forgers.id },
      { eventId: siege.id },
      { eventId: ambush.id }
    ])

    const openImage = async (user: TestUser | null, to: string) => {
      const page = await open(user, width, to)
      await page.getByTestId("map-arrow").first().waitFor()
      await page.evaluate(() => {
        const seen = { texts: [] as string[], pictures: 0 }
        Object.assign(window, { seen })
        const { fillText, drawImage } = CanvasRenderingContext2D.prototype
        CanvasRenderingContext2D.prototype.fillText = function (...drawn) {
          seen.texts.push(drawn[0])
          return fillText.apply(this, drawn)
        }
        CanvasRenderingContext2D.prototype.drawImage = function (
          this: CanvasRenderingContext2D,
          ...drawn: unknown[]
        ) {
          if (drawn[0] instanceof HTMLCanvasElement) seen.pictures++
          return (drawImage as (...values: unknown[]) => void).apply(this, drawn)
        } as typeof drawImage
      })
      if (user && isPhone) {
        await page.getByTestId("map-menu").tap()
        await page.getByTestId("map-menu-download").click()
      } else await page.getByTestId("map-download").click()
      await ready(page)
      return page
    }
    const ready = (page: Page) =>
      expect.poll(() => page.getByTestId("map-image-submit").isEnabled()).toBe(true)
    const seen = (page: Page) =>
      page.evaluate(() => {
        const { seen } = window as unknown as { seen: { texts: string[]; pictures: number } }
        const { texts, pictures } = seen
        Object.assign(seen, { texts: [], pictures: 0 })
        return { text: texts.join(" "), pictures }
      })
    const downloaded = async (page: Page) => {
      const shown = await page
        .getByTestId("map-image")
        .evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])
      const [file] = await Promise.all([
        page.waitForEvent("download"),
        page.getByTestId("map-image-submit").click()
      ])
      expect(file.suggestedFilename()).toMatch(/^crew-and-rivals-[\d-]{10}\.png$/)
      const bytes = await readFile(await file.path())
      expect(bytes.subarray(1, 4).toString()).toBe("PNG")
      expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual(shown)
      return shown
    }

    const page = await openImage(gm, `/my/maps/${map.id}`)
    const first = await seen(page)
    for (const shown of ["Crew and rivals", "Ilse Marrow", "sister", "Siege of", "witness"]) {
      expect(first.text).toContain(shown)
    }
    expect(first.text).not.toContain("Secret")
    expect(first.pictures).toBe(1)
    expect((await page.getByTestId("map-image-secrets").textContent())!.trim()).toBe(
      "1 private character, 1 private category, 1 private event, and 1 hidden relationship are not on it."
    )
    expect(await violations(page, '[role="dialog"]')).toEqual([])
    await fits(page)

    await page.getByTestId("map-image-everything").click()
    await page.getByTestId("map-image-dark").click()
    await ready(page)
    const everything = (await seen(page)).text
    for (const shown of ["Secret Grey", "Secret Forgers", "Secret ambush", "Secret rival"]) {
      expect(everything).toContain(shown)
    }
    expect(await violations(page, '[role="dialog"]')).toEqual([])
    const all = await downloaded(page)
    await page.getByTestId("map-image-preview").waitFor({ state: "detached" })
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-testid")))
      .toBe(isPhone ? "map-menu" : "map-download")
    await page.close()

    const visitor = await openImage(null, `/maps/${map.short_id}`)
    const shared = await seen(visitor)
    expect(shared.text).toBe(first.text)
    expect(await visitor.getByTestId("map-image-scope").count()).toBe(0)
    expect(await violations(visitor, '[role="dialog"]')).toEqual([])
    expect((await downloaded(visitor))[0]).toBeLessThanOrEqual(all[0]!)
    await visitor.close()
  })

  it("moves around a large map from its overview, which stays closed once closed", async () => {
    const world = await createWorld(gm)
    const people = []
    for (let index = 1; index <= 13; index++) {
      people.push(await createCharacter(world.id, `Sailor ${index}.`))
    }
    for (const [index, { id }] of people.slice(1).entries()) {
      await createRelationship(people[index]!.id, { characterId: id }, "captain")
    }
    const map = await createRelationshipMap(
      world.id,
      "Crew",
      people.map(({ id }) => ({ characterId: id }))
    )
    const overview = (page: Page) => page.getByTestId("map-overview")
    const isBeside = async (page: Page) => {
      const undo = (await page.getByTestId("map-arrange-undo").boundingBox())!
      const { x } = (await overview(page).boundingBox())!
      return undo.x + undo.width <= x
    }

    const page = await open(gm, 1440, `/my/maps/${map.id}`)
    await overview(page).getByRole("img", { name: "Overview of the map" }).waitFor()
    await page.getByTestId("map-arrange").click()
    await page.getByTestId("map-arrange-undo").waitFor()
    await saved(page)
    expect(await violations(page)).toEqual([])

    for (let step = 0; step < 3; step++) await page.getByTestId("map-zoomIn").click()
    const before = await middle(item(page, "Sailor 1."))
    const [x, y] = await middle(overview(page))
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 30, y, { steps: 6 })
    await page.mouse.up()
    await expect
      .poll(async () => (await middle(item(page, "Sailor 1.")))[0])
      .toBeLessThan(before[0] - 60)

    for (const width of [1024, 768]) {
      await page.setViewportSize({ width, height: 900 })
      await overview(page).waitFor()
      expect(await isBeside(page), String(width)).toBe(true)
      await fits(page)
    }
    await page.setViewportSize({ width: 1024, height: 900 })
    await page.getByTestId("map-fit").click()
    await item(page, "Sailor 1.").click()
    await page.getByTestId("map-panel").waitFor()
    await expect.poll(() => isBeside(page)).toBe(true)

    await page.getByTestId("map-overview-toggle").click()
    expect(await overview(page).count()).toBe(0)
    await page.goto(url(`/maps/${map.short_id}`), { waitUntil: "hydration" })
    await page.getByTestId("map-overview-toggle").waitFor()
    expect(await overview(page).count()).toBe(0)
    await page.getByTestId("map-overview-toggle").click()
    await overview(page).waitFor()
    await page.close()

    const visitor = await open(null, 1440, `/maps/${map.short_id}`)
    await overview(visitor).waitFor()
    expect(await violations(visitor)).toEqual([])
    await visitor.close()
    const phone = await open(null, 375, `/maps/${map.short_id}`)
    await phone.getByTestId("map-controls").waitFor()
    expect(await phone.getByTestId("map-overview-toggle").count()).toBe(0)
    expect(await overview(phone).count()).toBe(0)
    await phone.getByTestId("map-fit").tap()
    const areAllInside = async () => {
      const frame = (await phone.getByTestId("map-drawing").boundingBox())!
      const boxes = await phone
        .getByTestId("map-item")
        .evaluateAll((items) => items.map((element) => element.getBoundingClientRect().toJSON()))
      return boxes.every(
        ({ left, right, top, bottom }) =>
          left >= frame.x &&
          right <= frame.x + frame.width &&
          top >= frame.y &&
          bottom <= frame.y + frame.height
      )
    }
    await expect.poll(areAllInside).toBe(true)
    await phone.close()
  })

  it.each([1440, 375])("leads from an event to its day on the calendar at %ipx", async (width) => {
    const world = await createWorld(gm)
    const calendar = await createCalendar(world.id)
    const ilse = await createCharacter(world.id, "Ilse Marrow")
    const [siege, pact, wreck] = await Promise.all([
      createEvent(calendar.id, "Siege of Port-Cendre", { day: 12, month: 2, year: 7 }),
      createEvent(calendar.id, "Secret pact", { day: 20, month: 2, year: 7 }, { hidden: true }),
      createEvent(
        calendar.id,
        "Wreck",
        { day: 21, month: -1, year: 5 },
        { removed_months: { startDate: "Quarto" }, orphaned: true }
      )
    ])
    await createRelationship(
      ilse.id,
      { characterId: (await createCharacter(world.id, "Mira")).id },
      "sister"
    )
    await createRelationship(ilse.id, { eventId: siege.id }, "strategist")
    await createRelationship(ilse.id, { eventId: pact.id }, "signatory")
    const map = await createRelationshipMap(world.id, "Crew", [
      { characterId: ilse.id },
      ...[siege, pact, wreck].map(({ id }) => ({ eventId: id }))
    ])
    const day = (page: Page) => page.locator("h1").first()

    const page = await open(gm, width, `/my/maps/${map.id}`)
    await expect
      .poll(() => arrows(page))
      .toEqual([
        'Ilse Marrow, signatory during "Secret pact"',
        'Ilse Marrow, strategist during "Siege of Port-Cendre"'
      ])
    await item(page, "Wreck").click()
    await page.getByTestId("map-panel-lost").waitFor()
    expect(await violations(page)).toEqual([])
    await fits(page)
    await page.getByTestId("map-panel-see").click()
    await page.waitForURL(`**/my/calendars/${calendar.id}/events/orphans`)
    await page.getByText("Wreck").first().waitFor()
    await page.goBack()
    await item(page, "Siege").click()
    await page.getByTestId("map-panel-see").click()
    await page.waitForURL(`**/my/calendars/${calendar.id}?day=12&month=2&year=7`)
    await expect.poll(() => day(page).textContent()).toContain("12 Tertio 7")
    await page.goBack()
    await item(page, "Secret pact").click()
    await page.getByTestId("map-panel-see").click()
    await expect.poll(() => day(page).textContent()).toContain("20 Tertio 7")

    const visitor = await open(null, width, `/maps/${map.short_id}`)
    await item(visitor, "Siege").waitFor()
    expect(await visitor.getByTestId("map-item").count()).toBe(2)
    expect(await visitor.content()).not.toMatch(/Secret pact|signatory|Wreck/)
    expect(await violations(visitor)).toEqual([])
    await item(visitor, "Siege").click()
    await visitor.waitForURL(`**/calendars/*?day=12&month=2&year=7`)
    await expect.poll(() => day(visitor).textContent()).toContain("12 Tertio 7")

    await visitor.goto(url(`/characters/${ilse.short_id}`), { waitUntil: "hydration" })
    await visitor.getByTestId("character-relationships-tab-events").click()
    await expect
      .poll(async () => await visitor.getByTestId("character-relationship").allTextContents())
      .toHaveLength(1)
    expect(await violations(visitor)).toEqual([])
    await fits(visitor)
    await visitor.getByRole("link", { name: "Siege of Port-Cendre" }).click()
    await visitor.waitForURL(`**/calendars/*?day=12&month=2&year=7`)
    await Promise.all([page.close(), visitor.close()])
  })

  it("does not load the drawing library where there is no map", async () => {
    const world = await createWorld(gm)
    const tobin = await createCharacter(world.id, "Tobin Sel")
    const map = await createRelationshipMap(world.id, "Crew", [{ characterId: tobin.id }])
    const loadsLibrary = async (user: TestUser | null, to: string) => {
      const page = await createPage()
      await page
        .context()
        .addCookies((user?.cookies ?? []).map((cookie) => ({ ...cookie, url: url("/") })))
      const scripts: Promise<string>[] = []
      page.on("response", (response) => {
        if (response.url().endsWith(".js")) scripts.push(response.text().catch(() => ""))
      })
      await page.goto(url(to), { waitUntil: "networkidle" })
      const sources = await Promise.all(scripts)
      await page.close()
      expect(sources.length).toBeGreaterThan(0)
      return sources.some((source) => source.includes("vue-flow__node"))
    }
    expect(await loadsLibrary(gm, `/my/maps/${map.id}`)).toBe(true)
    for (const [user, to] of [
      [null, `/characters/${tobin.short_id}`],
      [null, "/explore"],
      [gm, `/my/worlds/${world.id}`],
      [gm, `/my/characters/${tobin.id}`]
    ] as const) {
      expect({ to, isLoaded: await loadsLibrary(user, to) }).toEqual({ to, isLoaded: false })
    }
  })
})
