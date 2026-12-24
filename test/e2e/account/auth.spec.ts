import { afterAll, describe, expect, inject, it } from "vitest"
import { createPage, fetch, setup, url } from "@nuxt/test-utils/e2e"
import { createClient } from "@supabase/supabase-js"
import {
  admin,
  createShowcaseCalendar,
  createUser,
  deleteUser,
  mailpitUrl,
  sessionCookies,
  uid,
  type TestUser
} from "../helpers/supabase"

const supabase = inject("supabase")

/** Latest magic link sent to `email`, read from Mailpit */
async function magicLinkFor(email: string) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const { messages = [] } = await (
      await globalThis.fetch(`${mailpitUrl}/api/v1/search?query=to:${email}`)
    ).json()
    if (messages.length) {
      const message = await (
        await globalThis.fetch(`${mailpitUrl}/api/v1/message/${messages[0].ID}`)
      ).json()
      return message.HTML.match(/href="([^"]*verify[^"]*)"/)[1].replaceAll("&amp;", "&") as string
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error(`No email for ${email}`)
}

describe("authentication", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  const created: string[] = []
  afterAll(async () => {
    for (const id of created) {
      await admin.from("users").delete().eq("id", id)
      await admin.auth.admin.deleteUser(id)
    }
  })

  it("signs a new user in with a magic link that lands on /my/", async () => {
    const email = `e2e-magic-${uid()}@example.com`
    // PKCE, like the browser: the code verifier stays in this client's storage
    const memory = new Map<string, string>()
    const client = createClient(supabase.url, supabase.publishableKey, {
      auth: {
        flowType: "pkce",
        persistSession: false,
        storage: {
          getItem: (key) => memory.get(key) ?? null,
          setItem: (key, value) => void memory.set(key, value),
          removeItem: (key) => void memory.delete(key)
        }
      }
    })

    const { error } = await client.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: url("/my/"), data: { full_name: "Magic User" } }
    })
    expect(error).toBeNull()

    const redirect = await globalThis.fetch(await magicLinkFor(email), { redirect: "manual" })
    const location = new URL(redirect.headers.get("location")!)
    expect(location.pathname).toBe("/my/")

    const { data, error: exchangeError } = await client.auth.exchangeCodeForSession(
      location.searchParams.get("code")!
    )
    expect(exchangeError).toBeNull()
    created.push(data.user!.id)

    // The session works with the app's server routes and carries the role from the JWT hook
    const cookie = sessionCookies(data.session!)
      .map((c) => `${c.name}=${c.value}`)
      .join("; ")
    const worlds = await fetch(`/api/worlds/query?gmId=${data.user!.id}`, { headers: { cookie } })
    expect(worlds.status).toBe(200)
    const claims = JSON.parse(
      Buffer.from(data.session!.access_token.split(".")[1]!, "base64url").toString()
    )
    expect(claims.user_role).toBe("user")
  })

  it("logs out from the user menu", async () => {
    const gm = await createUser("Showcase GM")
    created.push(gm.id)
    const calendar = await createShowcaseCalendar(gm)
    const user: TestUser = await createUser("Leaving User")
    created.push(user.id)

    const page = await createPage()
    await page
      .context()
      .addCookies([
        ...user.cookies.map((c) => ({ ...c, url: url("/") })),
        { name: "tttools_lang", value: "en", url: url("/") }
      ])
    // The user menu lives in the app layout's sidebar (calendar pages, dashboard)
    await page.goto(url(`/calendars/${calendar.short_id}`), { waitUntil: "hydration" })

    const userMenu = page.locator('button[aria-haspopup="menu"]').first()
    await userMenu.click()
    await expect.poll(() => page.getByText(user.email).isVisible()).toBe(true)
    await page.getByRole("menuitem", { name: "Log out" }).click()

    await expect
      .poll(async () => (await page.context().cookies()).some((c) => c.name.includes("auth-token")))
      .toBe(false)
    await page.reload({ waitUntil: "networkidle" })
    await userMenu.click()
    await expect.poll(() => page.getByRole("menuitem", { name: "Log in" }).isVisible()).toBe(true)
    await page.close()
    await deleteUser(user)
    created.pop()
  })
})
