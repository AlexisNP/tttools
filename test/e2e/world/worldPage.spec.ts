import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { createPage, fetch, setup, url } from "@nuxt/test-utils/e2e"
import {
  createCalendar,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

describe("world page", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let other: TestUser
  let draft: { id: number; name: string }
  let sibling: { id: number; name: string }
  let calendars: { name: string }[]

  beforeAll(async () => {
    ;[gm, other] = await Promise.all([createUser("World GM"), createUser("Other")])
    ;[draft, sibling] = await Promise.all([createWorld(gm, "draft"), createWorld(gm, "published")])
    calendars = await Promise.all([createCalendar(draft.id, "draft"), createCalendar(sibling.id)])
  })
  afterAll(async () => {
    await Promise.all([deleteUser(gm), deleteUser(other)])
  })

  const load = (user: TestUser, worldId: number) =>
    fetch(`/my/worlds/${worldId}`, { headers: { cookie: `${user.cookie}; tttools_lang=en` } })

  // Regression: the world was fetched without the user's cookies during SSR, so a draft
  // world came back empty and the page crashed with a 500
  it("renders the GM's draft world on a direct load", async () => {
    const res = await load(gm, draft.id)

    expect(res.status).toBe(200)
    const html = await res.text()
    expect(html).toContain(`<title>${draft.name}`)
    // The edit button is icon-only
    expect(html).toContain('aria-label="Edit world"')
  })

  it("shows a public world to other users without its edit button", async () => {
    const [owned, visited] = await Promise.all(
      [gm, other].map(async (user) => (await load(user, sibling.id)).text())
    )

    expect(owned).toContain('aria-label="Edit world"')
    expect(visited).toContain(`<title>${sibling.name}`)
    expect(visited).not.toContain('aria-label="Edit world"')
  })

  it("tells other users the world does not exist", async () => {
    const res = await load(other, draft.id)

    expect(res.status).toBe(200)
    expect(await res.text()).toContain("<title>World not found")
  })

  // Regression: the calendar list ignored the world and showed every calendar the user could see
  it("lists only this world's calendars", async () => {
    const page = await createPage(undefined, { viewport: { width: 1440, height: 900 } })
    await page
      .context()
      .addCookies([
        { name: "tttools_lang", value: "en", url: url("/") },
        ...gm.cookies.map((c) => ({ ...c, url: url("/") }))
      ])
    await page.goto(url(`/my/worlds/${draft.id}`), { waitUntil: "hydration" })

    // Calendar cards (and the "Add a calendar" card) have level-3 titles
    const titles = page.getByRole("heading", { level: 3 })
    await expect.poll(() => titles.allTextContents()).toContain(calendars[0]!.name)
    expect(await titles.allTextContents()).not.toContain(calendars[1]!.name)
    expect(await page.getByText("Calendrier solaire").count()).toBe(0)
    await page.close()
  })
})
