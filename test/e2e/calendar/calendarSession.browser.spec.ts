import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, setup, url } from "@nuxt/test-utils/e2e"
import {
  createCalendar,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

type Page = Awaited<ReturnType<typeof createPage>>
type SessionChange = "refreshSession" | "signOut"

describe("a session that changes on the public calendar page", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let path: string

  beforeAll(async () => {
    gm = await createUser("Session GM")
    const calendar = await createCalendar((await createWorld(gm)).id)
    path = `/calendars/${calendar.short_id}`
    await createEvent(calendar.id, "Harvest fair")
    await createEvent(calendar.id, "Secret council", undefined, { hidden: true })
  })
  afterAll(() => deleteUser(gm))

  async function openCalendar() {
    const page = await createPage(undefined, { viewport: { width: 1440, height: 900 } })
    page.setDefaultTimeout(10_000)
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((cookie) => ({ ...cookie, url: url("/") }))
      ])
    await page.goto(url(path), { waitUntil: "networkidle" })
    return page
  }

  const changeSession = (page: Page, change: SessionChange) =>
    page.evaluate(async (change) => {
      const { $nuxt } = (
        document.querySelector("#__nuxt") as unknown as {
          __vue_app__: {
            $nuxt: {
              payload: { state: Record<string, unknown> }
              $supabase: {
                client: { auth: Record<SessionChange, () => Promise<{ error: Error | null }>> }
              }
            }
          }
        }
      ).__vue_app__
      const user = () => $nuxt.payload.state.$ssupabase_user
      const before = user()
      const { error } = await $nuxt.$supabase.client.auth[change]()
      if (error) throw error
      while (user() === before) await new Promise((resolve) => setTimeout(resolve, 20))
    }, change)

  it("keeps the form being filled in when the session is renewed", async () => {
    const page = await openCalendar()
    await page.getByRole("button", { name: "New event" }).click()
    const title = page.locator("#new-event-title")
    await title.fill("Half written")
    const reloads: string[] = []
    page.on("request", (request) => {
      if (request.url().includes("/api/calendars/query")) reloads.push(request.url())
    })

    await changeSession(page, "refreshSession")
    await page.waitForTimeout(500)

    expect(await title.count()).toBe(1)
    expect(await title.inputValue()).toBe("Half written")
    expect(reloads).toEqual([])
    await page.close()
  })

  it("loads the calendar again as a visitor once signed out", async () => {
    const page = await openCalendar()
    const secret = page.getByRole("button", { name: "Secret council" })
    await secret.waitFor()

    await changeSession(page, "signOut")

    await secret.waitFor({ state: "detached" })
    await page.getByRole("button", { name: "Harvest fair" }).waitFor()
    expect(await page.getByRole("button", { name: "New event" }).count()).toBe(0)
    await page.close()
  })
})
