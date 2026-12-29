import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { $fetch, createPage, fetch, setup } from "@nuxt/test-utils/e2e"
import {
  admin,
  createCalendar,
  createCharacter,
  createShowcaseCalendar,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

const inLang = (lang: "en" | "fr") => ({ headers: { cookie: `tttools_lang=${lang}` } })

interface DescribedNode {
  "@type": string
  [property: string]: unknown
}

function structuredData(html: string): DescribedNode[] {
  const scripts = [
    ...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)
  ]
  expect(scripts.length).toBeLessThanOrEqual(1)
  return scripts[0] ? JSON.parse(scripts[0][1]!)["@graph"] : []
}

function indexing(html: string) {
  const robots = [...html.matchAll(/<meta name="robots" content="([^"]*)"/g)].map((tag) => tag[1])
  const canonical = [...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map((tag) => {
    const { pathname, search } = new URL(tag[1]!)
    return pathname + search
  })
  return { robots, canonical }
}

function preview(html: string): Record<string, string> {
  const tags = [...html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)"/g)]
    .map(([, key, content]) => [key!, content!.replaceAll("&quot;", '"')] as const)
    .filter(([key]) => /^(?:og|twitter):|^theme-color$/.test(key))
  expect(new Set(tags.map(([key]) => key)).size).toBe(tags.length)
  return Object.fromEntries(tags)
}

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

  it("loads its scripts after the stylesheet, not alongside it", async () => {
    const html = await $fetch<string>("/")
    const scripts = html.match(/<link rel="modulepreload"[^>]*>/g) ?? []
    expect(scripts.length).toBeGreaterThan(0)
    expect(scripts.filter((link) => !link.includes('fetchpriority="low"'))).toEqual([])
    expect(html.match(/<link rel="stylesheet"[^>]*>/)?.[0]).not.toContain("fetchpriority")
  })

  it.each(["/", "/explore", "/about"])(
    "does not fetch the text editor ahead on %s",
    async (path) => {
      const html = await $fetch<string>(path)
      const links = [
        ...html.matchAll(/<link rel="(?:modulepreload|prefetch)"[^>]*href="([^"]+\.js)"/g)
      ]
      expect(links.length).toBeGreaterThan(0)
      const scripts = await Promise.all(links.map(async ([, src]) => (await fetch(src!)).text()))
      expect(scripts.filter((script) => script.includes("ProseMirror"))).toHaveLength(0)
    }
  )

  async function runsInjectedScript(path: string) {
    const page = await createPage()
    await page.goto(new URL(path, inject("e2eHost")).href, { waitUntil: "hydration" })
    const injected = await page.evaluate(
      () =>
        "pwned" in window ||
        [...document.scripts].some((script) => script.text.startsWith("window.pwned"))
    )
    await page.close()
    return injected
  }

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
    expect(en).toContain("Search engines can list the calendars shown on Explore")
    expect(fr).toContain(
      "Les moteurs de recherche peuvent référencer les calendriers affichés dans Explorer"
    )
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

  it("describes the site on the home page, per language", async () => {
    for (const [lang, tagline] of [
      ["en", "Create a calendar for your tabletop setting"],
      ["fr", "Créez un calendrier pour votre univers"]
    ] as const) {
      const nodes = structuredData(await $fetch<string>("/", inLang(lang)))

      expect(nodes.map((node) => node["@type"])).toEqual(["WebSite", "WebApplication"])
      expect(nodes[0]).toMatchObject({ name: "TTTools", url: expect.stringMatching(/^http.*\/$/) })
      expect(nodes[1]!.description).toContain(tagline)
    }
  })

  it("describes the calendars Explore lists, and nothing on the legal pages", async () => {
    const [page] = structuredData(await $fetch<string>("/explore", inLang("en")))
    const { itemListElement } = page!.mainEntity as {
      itemListElement: { position: number; item: { name: string; url: string } }[]
    }

    expect(page).toMatchObject({ "@type": "CollectionPage", name: "Explore worlds" })
    expect(itemListElement.map(({ position }) => position)).toEqual(
      itemListElement.map((_, index) => index + 1)
    )
    const described = itemListElement.find(({ item }) => item.name === showcase.name)
    expect(described?.item.url).toMatch(new RegExp(`/calendars/${showcase.short_id}$`))

    expect(structuredData(await $fetch<string>("/about", inLang("en")))).toEqual([])
  })

  it("describes an approved calendar, with its place under Explore", async () => {
    const nodes = structuredData(
      await $fetch<string>(`/calendars/${showcase.short_id}`, inLang("en"))
    )

    expect(nodes.map((node) => node["@type"])).toEqual(["CreativeWork", "BreadcrumbList"])
    expect(nodes[0]).toMatchObject({
      name: showcase.name,
      url: expect.stringMatching(new RegExp(`/calendars/${showcase.short_id}$`))
    })
    expect(nodes[0]).not.toHaveProperty("author")
    expect(nodes[1]!.itemListElement).toMatchObject([{ name: "Explore" }, { name: showcase.name }])
  })

  it("does not describe a calendar waiting for its review, or an unknown one", async () => {
    const pending = await createCalendar((await createWorld(gm)).id)
    const html = await $fetch<string>(`/calendars/${pending.short_id}`, inLang("en"))

    expect(html).toContain(`<title>${pending.name}`)
    expect(structuredData(html)).toEqual([])
    expect(structuredData(await $fetch<string>("/calendars/does-not-exist", inLang("en")))).toEqual(
      []
    )
  })

  it("keeps a calendar's name from leaving the script that describes it", async () => {
    const name = "</script><script>window.pwned=1</script>"
    const hostile = await createCalendar((await createWorld(gm)).id, "published", {
      name,
      list_on_explore: true,
      review_status: "approved"
    })

    for (const path of [`/calendars/${hostile.short_id}`, "/explore"]) {
      const html = await $fetch<string>(path, inLang("en"))
      expect(await runsInjectedScript(path)).toBe(false)
      expect(JSON.stringify(structuredData(html))).toContain(JSON.stringify(name).slice(1, -1))
    }
    const [work] = structuredData(
      await $fetch<string>(`/calendars/${hostile.short_id}`, inLang("en"))
    )
    expect(work!.name).toBe(name)
  })

  it("opens the public pages to search engines, each at one address", async () => {
    const calendar = `/calendars/${showcase.short_id}`
    for (const [path, canonical] of [
      ["/", "/"],
      ["/explore", "/explore"],
      ["/about", "/about"],
      ["/privacy", "/privacy"],
      ["/rules", "/rules"],
      [calendar, calendar],
      [`${calendar}?day=1&month=2&year=3`, calendar]
    ] as const) {
      expect(indexing(await $fetch<string>(path, inLang("en"))), path).toEqual({
        robots: ["index, follow"],
        canonical: [canonical]
      })
    }
  })

  it("keeps the other pages out of search engines", async () => {
    const pending = await createCalendar((await createWorld(gm)).id)
    for (const path of [
      `/users/${gm.id}`,
      `/calendars/${pending.short_id}`,
      "/calendars/does-not-exist"
    ]) {
      expect(indexing(await $fetch<string>(path, inLang("en"))), path).toEqual({
        robots: ["noindex, nofollow"],
        canonical: []
      })
    }
    const missing = await fetch("/explore/no-such-page", {
      headers: { ...inLang("en").headers, accept: "text/html" }
    })
    expect(missing.status).toBe(404)
    expect(indexing(await missing.text()).robots).toEqual(["noindex, nofollow"])

    for (const path of ["/my", "/my/", "/my/account"]) {
      const res = await fetch(path, { redirect: "manual" })
      expect(res.headers.get("x-robots-tag"), path).toBe("noindex, nofollow")
    }
    expect((await fetch("/")).headers.get("x-robots-tag")).toBeNull()
  })

  it("gives every page the site's preview tags, in the form apps read", async () => {
    for (const [path, title] of [
      ["/", "TTTools · Fantasy calendars for TTRPGs"],
      ["/explore", "Explore worlds"],
      ["/about", "About this app"],
      ["/calendars/does-not-exist", "Calendar not found"]
    ] as const) {
      const html = await $fetch<string>(path, inLang("en"))
      expect(html).not.toContain('name="og:')
      expect(preview(html), path).toEqual({
        "og:site_name": "TTTools",
        "og:type": "website",
        "og:title": title,
        "og:image": expect.stringMatching(/^http.*\/images\/previews\/site\.png$/),
        "twitter:card": "summary_large_image",
        "theme-color": "#2F5D57"
      })
    }
  })

  it("shows the world's landscape in the preview, or its banner when it has one", async () => {
    const world = await createWorld(gm)
    const calendar = await createCalendar(world.id)
    const previewWith = async (columns: Record<string, unknown>) => {
      const { error } = await admin.from("worlds").update(columns).eq("id", world.id)
      expect(error).toBeNull()
      return preview(await $fetch<string>(`/calendars/${calendar.short_id}`, inLang("en")))
    }

    const landscape = await previewWith({ scene: "tide" })
    const picture = new URL(landscape["og:image"]!)
    expect(picture.pathname).toBe("/images/previews/tide.png")
    expect(landscape).toMatchObject({ "og:image:width": "1200", "og:image:height": "630" })
    expect(landscape).not.toHaveProperty("og:image:alt")
    const file = await fetch(picture.pathname)
    expect(file.status).toBe(200)
    expect(file.headers.get("content-type")).toBe("image/png")

    const banner = await previewWith({ banner_path: `${world.id}/banner.webp` })
    expect(banner["og:image"]).toBe(
      `${inject("supabase").url}/storage/v1/object/public/world-banners/${world.id}/banner.webp`
    )
    expect(banner["og:image:alt"]).toBe(world.name)
    expect(banner).not.toHaveProperty("og:image:width")
    expect(banner).not.toHaveProperty("og:image:height")
  })

  it("previews a shared calendar with its name, today's date and its author", async () => {
    const path = `/calendars/${showcase.short_id}`
    const tags = preview(await $fetch<string>(path, inLang("en")))
    expect(tags).toMatchObject({
      "og:title": showcase.name,
      "og:description": "Glima 23 Istren 3209 AH"
    })
    expect(new URL(tags["og:url"]!).pathname).toBe(path)
    expect(new URL(tags["og:url"]!).search).toBe("")

    await admin.from("profiles").update({ name: "Tarn Hollow" }).eq("user_id", gm.id)
    try {
      for (const lang of ["en", "fr"] as const) {
        const signed = preview(await $fetch<string>(path, inLang(lang)))
        expect(signed["og:description"]).toBe("Glima 23 Istren 3209 AH · Tarn Hollow")
      }
    } finally {
      await admin.from("profiles").update({ name: null }).eq("user_id", gm.id)
    }
  })

  it("previews the date a link was copied on, or the nearest one that exists", async () => {
    const path = `/calendars/${showcase.short_id}`
    for (const [day, shown] of [
      [1, 1],
      [99, 32]
    ]) {
      const html = await $fetch<string>(`${path}?day=${day}&month=2&year=3209`, inLang("en"))
      const tags = preview(html)
      expect(tags["og:description"]).toContain(`${shown} Corvane 3209 AH`)
      expect(new URL(tags["og:url"]!).search).toBe(`?day=${shown}&month=2&year=3209`)
      expect(indexing(html).canonical).toEqual([path])
    }
  })

  it.each([
    ["words", "?day=abc&month=2&year=3209"],
    ["a month the calendar does not have", "?day=1&month=99&year=3209"],
    ["no year", "?day=1&month=2"]
  ])("previews today for a link with %s", async (_, search) => {
    const path = `/calendars/${showcase.short_id}`
    const tags = preview(await $fetch<string>(path + search, inLang("en")))
    expect(tags["og:description"]).toBe("Glima 23 Istren 3209 AH")
    expect(new URL(tags["og:url"]!).search).toBe("")
  })

  it("previews every calendar visitors can open, and no other", async () => {
    const world = await createWorld(gm)
    const [pending, draft] = await Promise.all([
      createCalendar(world.id),
      createCalendar(world.id, "draft")
    ])

    const shared = preview(await $fetch<string>(`/calendars/${pending.short_id}`, inLang("en")))
    expect(shared).toMatchObject({ "og:title": pending.name, "og:description": "10 Secundo 5" })

    const html = await $fetch<string>(`/calendars/${draft.short_id}`, inLang("en"))
    expect(preview(html)["og:title"]).toBe("Calendar not found")
    expect(html).not.toContain(draft.name)
  })

  it("previews a public character with its summary, and its portrait or its world's landscape", async () => {
    const world = await createWorld(gm)
    await admin.from("worlds").update({ scene: "tide" }).eq("id", world.id)
    const name = '"><script>window.pwned=1</script>'
    const { id, short_id } = await createCharacter(world.id, name, {
      description: "Harbour captain"
    })
    const path = `/characters/${short_id}`
    const read = async () => $fetch<string>(path, inLang("en"))

    const html = await read()
    const landscape = preview(html)
    expect(landscape).toMatchObject({
      "og:title": name,
      "og:description": "Harbour captain",
      "og:image:width": "1200",
      "twitter:card": "summary_large_image"
    })
    expect(new URL(landscape["og:url"]!).pathname).toBe(path)
    expect(new URL(landscape["og:image"]!).pathname).toBe("/images/previews/tide.png")
    expect(indexing(html)).toEqual({ robots: ["noindex, nofollow"], canonical: [] })
    expect(await runsInjectedScript(path)).toBe(false)

    const portrait = `${id}/portrait.webp`
    await admin.from("characters").update({ name: "Ysolde", portrait_path: portrait }).eq("id", id)
    const tags = preview(await read())
    expect(tags).toMatchObject({
      "og:image": `${inject("supabase").url}/storage/v1/object/public/character-portraits/${portrait}`,
      "og:image:alt": "Portrait of Ysolde",
      "twitter:card": "summary"
    })
    expect(tags).not.toHaveProperty("og:image:width")

    await admin.from("characters").update({ hidden: true }).eq("id", id)
    const missing = await fetch(path, inLang("en"))
    expect(missing.status).toBe(404)
    const page = await missing.text()
    expect(preview(page)["og:title"]).toBe("Character not found")
    expect(page).not.toContain("Ysolde")
  })

  it("keeps a calendar's name from leaving the preview's tags", async () => {
    const name = '"><script>window.pwned=1</script>'
    const hostile = await createCalendar((await createWorld(gm)).id, "published", { name })
    const html = await $fetch<string>(`/calendars/${hostile.short_id}`, inLang("en"))

    expect(preview(html)["og:title"]).toBe(name)
    expect(html).not.toContain('content=""><script>')
    expect(await runsInjectedScript(`/calendars/${hostile.short_id}`)).toBe(false)
  })

  it("keeps an account's name from leaving the preview's tags", async () => {
    const name = '"><script>window.pwned=1</script>'
    await admin.from("profiles").update({ name }).eq("user_id", gm.id)
    try {
      const html = await $fetch<string>(`/users/${gm.id}`, inLang("en"))
      expect(preview(html)["og:title"]).toBe(name)
      expect(html).not.toContain('content=""><script>')
      expect(await runsInjectedScript(`/users/${gm.id}`)).toBe(false)
    } finally {
      await admin.from("profiles").update({ name: null }).eq("user_id", gm.id)
    }
  })

  it("renders a published calendar with its name as the title", async () => {
    const html = await $fetch<string>(`/calendars/${showcase.short_id}`, inLang("en"))

    expect(html).toContain(`<title>${showcase.name}`)
    const caption = html.split('data-testid="calendar-caption"')[1]?.slice(0, 1000)
    expect(caption).toContain(showcase.name)
    expect(caption).toContain("an unnamed author")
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
