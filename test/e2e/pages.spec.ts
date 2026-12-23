import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { $fetch, createPage, fetch, setup } from "@nuxt/test-utils/e2e"
import {
  createCalendar,
  createShowcaseCalendar,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "./helpers/supabase"

const inLang = (lang: "en" | "fr") => ({ headers: { cookie: `tttools_lang=${lang}` } })

describe("server-rendered pages", async () => {
  await setup({ host: inject("e2eHost"), browser: true })

  let gm: TestUser
  let draftWorldName: string
  let showcase: Awaited<ReturnType<typeof createShowcaseCalendar>>

  beforeAll(async () => {
    gm = await createUser("Page Tester")
    draftWorldName = (await createWorld(gm, "draft")).name
    showcase = await createShowcaseCalendar(gm)
  })

  afterAll(async () => {
    await deleteUser(gm)
  })

  it("renders the home page in English and French", async () => {
    expect(await $fetch<string>("/", inLang("en"))).toContain("Keep track of time in your worlds.")
    expect(await $fetch<string>("/", inLang("fr"))).not.toContain(
      "Keep track of time in your worlds."
    )
  })

  it("sets the page language on <html>, per language", async () => {
    expect(await $fetch<string>("/", inLang("en"))).toMatch(/<html[^>]*\slang="en"/)
    expect(await $fetch<string>("/", inLang("fr"))).toMatch(/<html[^>]*\slang="fr"/)
    // A calendar page too: it has its own layout
    const calendar = `/calendars/${showcase.short_id}`
    expect(await $fetch<string>(calendar, inLang("fr"))).toMatch(/<html[^>]*\slang="fr"/)
  })

  it("renders the legal notice from Nuxt Content, per language", async () => {
    expect(await $fetch<string>("/about", inLang("en"))).toContain("Legal notice")
    expect(await $fetch<string>("/about", inLang("fr"))).toContain("Mentions légales")
  })

  it("says in the terms and the rules that accounts can be banned", async () => {
    expect(await $fetch<string>("/about", inLang("en"))).toContain(
      "Ban an account, for up to 90 days"
    )
    expect(await $fetch<string>("/about", inLang("fr"))).toContain(
      "Bannir un compte, pour 90 jours"
    )
    expect(await $fetch<string>("/rules", inLang("en"))).toContain("Ban an account, temporarily")
    expect(await $fetch<string>("/rules", inLang("fr"))).toContain(
      "Bannir un compte, temporairement"
    )
  })

  it("renders the privacy policy to visitors, per language", async () => {
    const en = await $fetch<string>("/privacy", inLang("en"))
    const fr = await $fetch<string>("/privacy", inLang("fr"))

    expect(en).toContain("Who is responsible")
    expect(en).toMatch(/<title>Privacy policy[^<]*<\/title>/)
    expect(fr).toContain("Qui est responsable")
    expect(fr).toContain("Politique de confidentialité")
  })

  it("renders the rules to visitors, per language", async () => {
    const en = await $fetch<string>("/rules", inLang("en"))
    const fr = await $fetch<string>("/rules", inLang("fr"))

    expect(en).toContain("Respect other people")
    expect(en).toMatch(/<title>Rules[^<]*<\/title>/)
    expect(fr).toContain("Respecter les autres")
    expect(fr).toMatch(/<title>Règles[^<]*<\/title>/)
    for (const html of [en, fr]) expect(html).toContain('href="mailto:rpg@alexcreates.fr"')
  })

  it("links to the rules from the footer, the terms and the privacy policy", async () => {
    expect(await $fetch<string>("/", inLang("en"))).toContain('href="/rules"')
    for (const lang of ["en", "fr"] as const) {
      const about = await $fetch<string>("/about", inLang(lang))
      const privacy = await $fetch<string>("/privacy", inLang(lang))
      expect(about.match(/href="\/rules"/g)).toHaveLength(5)
      expect(privacy.match(/href="\/rules"/g)).toHaveLength(2)
    }
  })

  it("renders a profile to visitors, and answers 404 when there is none", async () => {
    const world = await createWorld(gm)
    const calendar = await createCalendar(world.id)

    const profile = await fetch(`/users/${gm.id}`, inLang("en"))
    expect(profile.status).toBe(200)
    const html = await profile.text()
    expect(html).toMatch(/<title>Unnamed author[^<]*<\/title>/)
    expect(html).toContain(calendar.name)
    expect(html).not.toContain(gm.email)
    expect(html).not.toContain("Page Tester")

    const unknown = await fetch("/users/00000000-0000-4000-8000-000000000000", inLang("en"))
    expect(unknown.status).toBe(404)
    expect(await unknown.text()).toContain("this person has nothing public")
    expect((await fetch("/users/12", inLang("en"))).status).toBe(404)
  })

  it("answers the health check", async () => {
    const res = await fetch("/api/health")

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ ok: true })
  })

  it("only serves the texts of the legal pages", async () => {
    expect((await fetch("/api/content/privacy?locale=en")).status).toBe(200)
    expect((await fetch("/api/content/other?locale=en")).status).toBe(401)
  })

  it("lists published worlds on Explore, but not drafts", async () => {
    const html = await $fetch<string>("/explore", inLang("en"))

    expect(html).toContain(showcase.world.name)
    expect(html).not.toContain(draftWorldName)
  })

  it("renders a published calendar with its name as the title", async () => {
    const html = await $fetch<string>(`/calendars/${showcase.short_id}`, inLang("en"))

    expect(html).toContain(`<title>${showcase.name}`)
  })

  it("tells visitors when a calendar does not exist", async () => {
    const html = await $fetch<string>("/calendars/does-not-exist", inLang("en"))

    expect(html).toContain("<title>Calendar not found")
  })

  it("does not show a draft calendar to visitors", async () => {
    const draft = await createCalendar((await createWorld(gm, "published")).id, "draft")

    const html = await $fetch<string>(`/calendars/${draft.short_id}`, inLang("en"))

    expect(html).toContain("<title>Calendar not found")
    expect(html).not.toContain(draft.name)
  })

  it("resolves the logged-in user on the server", async () => {
    const res = await fetch("/", { headers: { cookie: `${gm.cookie}; tttools_lang=en` } })
    const html = await res.text()

    // useSupabaseUser() claims are serialized in the page payload
    expect(html).toContain(gm.id)
    expect(html).toContain("Page Tester")
  })

  it("hydrates in a browser without errors", async () => {
    const page = await createPage()
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))

    await page.goto(new URL("/", inject("e2eHost")).href, { waitUntil: "hydration" })

    expect(await page.title()).toContain("TTTools")
    expect(errors).toEqual([])
    await page.close()
  })
})
