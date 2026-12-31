import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import type { Page } from "playwright-core"
import { admin, createUser, createWorld, deleteUser, type TestUser } from "../helpers/supabase"

describe("editing a world without live updates", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser

  beforeAll(async () => {
    gm = await createUser("World Edit GM")
  })
  afterAll(() => deleteUser(gm))

  async function open(path: string) {
    const page = await createPage(undefined, { viewport: { width: 1440, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page.routeWebSocket(/\/realtime\//, () => {})
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(path), { waitUntil: "hydration" })
    return page
  }

  async function renameThenReopen(page: Page, newName: string, openForm: () => Promise<void>) {
    const dialog = page.getByRole("alertdialog")
    await dialog.locator("#new-world-name").fill(newName)
    await dialog.getByRole("button", { name: "Save" }).click()
    await expect.poll(() => dialog.isVisible()).toBe(false)

    await openForm()
    await expect.poll(() => dialog.locator("#new-world-name").inputValue()).toBe(newName)
  }

  it("reopens with what was just saved, from the list of worlds", async () => {
    const world = await createWorld(gm)
    const page = await open("/my")
    const openForm = async () => {
      const card = page.locator("li", { has: page.locator(`a[href$="/my/worlds/${world.id}"]`) })
      await card.locator("a").focus()
      await card.getByTestId("world-card-edit").click()
    }

    await openForm()
    await renameThenReopen(page, "Monde renommé", openForm)
    await page.close()
  })

  it("reopens with what was just saved, from the world page", async () => {
    const world = await createWorld(gm)
    const page = await open(`/my/worlds/${world.id}`)
    const openForm = () =>
      page.getByRole("heading", { level: 1 }).locator("xpath=../..").getByRole("button").click()

    await openForm()
    await renameThenReopen(page, "Monde renommé", openForm)
    expect(await page.locator("h1").textContent()).toContain("Monde renommé")
    await page.close()
  })

  it("saves when Enter is pressed in the name", async () => {
    const world = await createWorld(gm)
    const page = await open(`/my/worlds/${world.id}`)
    await page.getByRole("heading", { level: 1 }).locator("xpath=../..").getByRole("button").click()
    const dialog = page.getByRole("alertdialog")
    await dialog.locator(".ProseMirror").fill("By the river")
    await dialog.locator("#new-world-name").fill("Renamed with Enter")
    await dialog.locator("#new-world-name").press("Enter")
    await expect.poll(() => dialog.isVisible()).toBe(false)

    const { data } = await admin
      .from("worlds")
      .select("name, description")
      .eq("id", world.id)
      .single()
    expect(data).toEqual({ name: "Renamed with Enter", description: "<p>By the river</p>" })
    await page.close()
  })
})
