import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, getQuery } from "h3"
import type { Character } from "@@/models/Characters"
import type { PublicProfile } from "@@/models/Profile"
import ProfilePage from "@/pages/users/[id].vue"
import { claims, OTHER_USER_ID } from "../../fixtures"
import { allByTestId, byTestId, text } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

let nextId = 0
let id: string
let answer: Partial<PublicProfile> | null

const worlds = (): PublicProfile["worlds"] => [
  {
    id: 1,
    name: "Vel",
    description: "<p>A river kingdom.</p>",
    calendars: [
      {
        id: 11,
        shortId: "annales",
        name: "Annales de Vel",
        createdAt: "2026-03-03T10:00:00Z",
        eventNb: [{ count: 148 }]
      },
      { id: 12, shortId: "tides", name: "Tides of Vel", eventNb: [{ count: 1 }] }
    ],
    characters: [],
    characterNb: 0
  },
  {
    id: 2,
    name: "Low Verlys",
    description: null,
    calendars: [{ id: 21, shortId: "market", name: "Market days", eventNb: [{ count: 0 }] }],
    characters: [],
    characterNb: 0
  }
]

let mounted: { unmount: () => void } | undefined

async function mountProfile() {
  registerEndpoint(`/api/users/${id}`, () => {
    if (answer) return { id, name: null, worlds: [], ...answer }
    throw createError({
      statusCode: 401,
      data: { errors: [{ path: ["id"], code: "profile_not_found", message: "Introuvable" }] }
    })
  })
  const page = await mountSuspended(ProfilePage, {
    route: `/users/${id}`,
    attachTo: document.body
  })
  mounted = page
  await flushPromises()
  return page
}

beforeEach(() => {
  id = `00000000-0000-4000-8000-${String(++nextId).padStart(12, "0")}`
  answer = { name: "Tarn Hollow", worlds: worlds() }
  user.value = null
})

afterEach(() => {
  useModeration().closeReport()
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
})

describe("profile page", () => {
  it("lists every public calendar, world by world", async () => {
    const page = await mountProfile()

    expect(page.get("h1").text()).toBe("Tarn Hollow")
    expect(byTestId("profile-counts")!.textContent!.trim()).toBe("2 worlds and 3 calendars.")
    expect(page.findAll("h2").map((title) => title.text())).toEqual(["Vel", "Low Verlys"])
    expect(byTestId("profile-world")!.textContent).toContain("A river kingdom.")
    expect(page.findAll('a[href^="/calendars/"]').map((link) => link.attributes("href"))).toEqual([
      "/calendars/annales",
      "/calendars/tides",
      "/calendars/market"
    ])
    expect(byTestId("calendar-card-meta")!.textContent!.trim()).toBe("148 available events")
    expect(byTestId("profile-empty")).toBeNull()
    expect(byTestId("profile-own")).toBeNull()
  })

  it("puts each world's main calendar first with its badge, when it shows others", async () => {
    const mark = (main?: number) =>
      worlds().map((world) => ({
        ...world,
        calendars: world.calendars.map((c) => ({ ...c, isMain: c.id === main || c.id === 21 }))
      }))
    const links = (page: Awaited<ReturnType<typeof mountProfile>>) =>
      page.findAll('a[href^="/calendars/"]').map((link) => link.attributes("href"))

    answer = { worlds: mark(12) }
    const page = await mountProfile()
    expect(links(page)).toEqual(["/calendars/tides", "/calendars/annales", "/calendars/market"])
    const badges = page.findAll('[data-testid="calendar-card-main"]')
    expect(badges).toHaveLength(1)
    expect(badges[0]!.element.closest("li")!.querySelector("a")!.getAttribute("href")).toBe(
      "/calendars/tides"
    )
    page.unmount()
    mounted = undefined

    id = `00000000-0000-4000-8000-${String(++nextId).padStart(12, "0")}`
    answer = { worlds: mark() }
    const unmarked = await mountProfile()
    expect(links(unmarked)[0]).toBe("/calendars/annales")
    expect(unmarked.find('[data-testid="calendar-card-main"]').exists()).toBe(false)
  })

  describe("with public characters", () => {
    const character = (index: number): Character => ({
      id: index,
      shortId: `c${index}`,
      name: `Guard ${index}`,
      hidden: false
    })
    const many = (count: number) =>
      Array.from({ length: count }, (_, index) => character(index + 1))
    const names = () => allByTestId("character-card").map((card) => text(card))

    it("shows a world's first three, then all of them, and moves to the next one", async () => {
      const asked: unknown[] = []
      let isFailing = true
      registerEndpoint("/api/characters/query", (event) => {
        asked.push(getQuery(event))
        if (isFailing) throw createError({ statusCode: 500 })
        return { data: many(5) }
      })
      user.value = claims(id)
      answer = { worlds: [{ ...worlds()[0]!, characters: many(3), characterNb: 5 }] }
      await mountProfile()

      expect(text(byTestId("profile-counts"))).toBe("1 world, 2 calendars and 5 characters.")
      expect(names()).toEqual(["Guard 1", "Guard 2", "Guard 3"])
      expect(byTestId("character-card")!.querySelector("a")!.getAttribute("href")).toBe(
        "/characters/c1"
      )
      const all = byTestId("profile-characters-all")!
      expect(text(all)).toBe("Show all 5 characters")

      all.click()
      await vi.waitFor(() =>
        expect(text(byTestId("profile-characters-error"))).toContain("could not be loaded")
      )
      isFailing = false
      all.click()
      await vi.waitFor(() => expect(names()).toHaveLength(5))
      expect(asked.at(-1)).toEqual({ worldId: "1", asVisitor: "true" })
      expect(byTestId("profile-characters-all")).toBeNull()
      expect(byTestId("profile-characters-error")).toBeNull()
      await vi.waitFor(() =>
        expect(document.activeElement?.getAttribute("aria-label")).toBe("Guard 4")
      )
    })

    it("shows a world that has no public calendar", async () => {
      answer = { worlds: [{ ...worlds()[1]!, calendars: [], characters: many(1), characterNb: 1 }] }
      await mountProfile()

      expect(text(byTestId("profile-counts"))).toBe("1 world and 1 character.")
      expect(names()).toEqual(["Guard 1"])
      expect(byTestId("profile-characters-all")).toBeNull()
    })
  })

  it("puts the moons between two worlds only", async () => {
    for (const nb of [0, 1, 3]) {
      id = `00000000-0000-4000-8000-${String(++nextId).padStart(12, "0")}`
      answer = {
        worlds: Array.from({ length: nb }, (_, index) => ({ ...worlds()[1]!, id: index + 1 }))
      }
      const page = await mountProfile()

      expect(page.findAll('[data-testid="scene-divider-moons"]')).toHaveLength(Math.max(0, nb - 1))
      page.unmount()
      mounted = undefined
    }
  })

  it("reports the account", async () => {
    user.value = claims(OTHER_USER_ID)
    await mountProfile()
    byTestId("report-account")!.click()
    await flushPromises()

    expect(useModeration().reportItem.value).toEqual({
      target: "account",
      accountId: id,
      name: "Tarn Hollow"
    })
    await vi.waitFor(() =>
      expect(document.body.querySelector('[role="dialog"] h2')!.textContent).toContain(
        "Report this account"
      )
    )
  })

  it("calls someone without a public name an unnamed author", async () => {
    answer = { name: null, worlds: worlds().slice(1) }
    const page = await mountProfile()

    expect(page.get("h1").text()).toBe("Unnamed author")
    expect(byTestId("profile-counts")!.textContent!.trim()).toBe("1 world and 1 calendar.")
  })

  it("says when nothing is public yet", async () => {
    answer = { name: "Sable Reed" }
    await mountProfile()

    expect(byTestId("profile-empty")!.textContent!.trim()).toBe("Nothing public yet.")
    expect(byTestId("profile-counts")).toBeNull()
    expect(byTestId("report-account")).not.toBeNull()
  })

  it("shows its owner what everyone sees, with a way to change the name, not a report", async () => {
    user.value = claims(id)
    const page = await mountProfile()

    expect(byTestId("profile-own")!.textContent).toContain("as everyone sees it")
    expect(byTestId("profile-own")!.querySelector("a")!.getAttribute("href")).toBe(
      "/my/account#public-name"
    )
    expect(byTestId("report-account")).toBeNull()
    expect(page.find('a[href="/calendars/annales"]').exists()).toBe(true)
    expect(page.find('a[href^="/my/calendars/"]').exists()).toBe(false)
  })

  it("says the profile is not found, without saying why", async () => {
    answer = null
    const page = await mountProfile()

    expect(page.get("h1").text()).toBe("Profile not found")
    expect(byTestId("profile-not-found")!.querySelector("a")!.getAttribute("href")).toBe("/explore")
    expect(byTestId("report-account")).toBeNull()
  })

  it("shows a name as text", async () => {
    answer = { name: "<b>Bold</b>" }
    const page = await mountProfile()

    expect(page.get("h1").text()).toBe("<b>Bold</b>")
    expect(page.find("h1 b").exists()).toBe(false)
  })
})
