import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"
import { setup } from "@nuxt/test-utils/e2e"
import type { EventSearchPage } from "@@/models/Relationships"
import { toSearchText } from "~/utils/text/search"
import { call } from "../helpers/api"
import {
  admin,
  createCalendar,
  createCategory,
  createEvent,
  createUser,
  createWorld,
  deleteUser,
  type TestUser
} from "../helpers/supabase"

const TITLES = [
  "Siège de Port-Cendre",
  "Œuvre d'été",
  "OEUVRE AU NOIR",
  "L’Ægide brisée",
  "Cœur-de-Loup",
  "Mort d'Ilse (1204)",
  "100 % des récoltes perdues",
  "Fête_des_moissons",
  "Ñandú & Çelik",
  "Übergang",
  "Straße nach Norden",
  "Łódź tombe",
  "Ørsted s'éveille",
  "İzmir",
  "Ναυμαχία της Σάμου",
  "Осада Йорвика",
  "東京の戦い",
  "ガンダム",
  "عيد الفطر",
  "x² + ½ = Ⅳ",
  "🔥 Incendie 🔥",
  "…"
]
const SEARCHES = [
  "",
  "  ",
  "%",
  "_",
  "\\",
  "siege de port cendre",
  "PORTCENDRE",
  "oeuvre",
  "œuvre",
  "aegide",
  "coeur de",
  "d'ilse",
  "1204",
  "nandu",
  "celik",
  "uber",
  "strasse",
  "straße",
  "lodz",
  "łódź",
  "ørsted",
  "izmir",
  "σαμου",
  "йорвик",
  "иорвик",
  "京の",
  "カンタム",
  "الفطر",
  "x2",
  "🔥",
  "incendie",
  "nothing at all"
]

describe("searching the events of a world in the API", async () => {
  await setup({ host: inject("e2eHost") })

  let gm: TestUser
  let other: TestUser
  let world: { id: number }
  let tides: { id: number; short_id: string; name: string }
  let titles: { id: number }

  const search = async (query: Record<string, string | number> = {}, worldId = world.id) => {
    const params = new URLSearchParams(
      Object.entries(query).map(([key, value]) => [key, String(value)])
    )
    const { status, body } = await call(gm, "GET", `/api/worlds/${worldId}/events?${params}`)
    expect(status, params.toString()).toBe(200)
    return body as EventSearchPage
  }
  const names = async (...args: Parameters<typeof search>) =>
    (await search(...args)).data.map(({ name }) => name)

  beforeAll(async () => {
    ;[gm, other] = await Promise.all([createUser("Alma"), createUser("Other")])
    ;[world, titles] = await Promise.all([createWorld(gm), createWorld(gm)])
    tides = await createCalendar(world.id)
    const written = await createCalendar(titles.id)
    await Promise.all(TITLES.map((title) => createEvent(written.id, title)))
  })

  afterAll(() => Promise.all([gm, other].map(deleteUser)))

  it("sends what a relationship needs, private events included, lost dates left out", async () => {
    const draft = await createCalendar(world.id, "draft")
    const secret = await createCategory(tides.id, "Betrayals", "violet", true)
    const [feast] = await Promise.all([
      createEvent(tides.id, "Gala feast", { day: 3, month: 1, year: 12 }),
      createEvent(tides.id, "Gala ambush", { day: 2, month: 1, year: 12 }, { hidden: true }),
      createEvent(
        tides.id,
        "Gala plot",
        { day: 9, month: 0, year: 12 },
        { categoryIds: [secret.id] }
      ),
      createEvent(tides.id, "Gala of old", { day: 30, month: 2, year: -4 }),
      createEvent(tides.id, "Gala without a day", undefined, { orphaned: true }),
      createEvent(draft.id, "Gala to come", { day: 1, month: 0, year: 1 })
    ])

    const { data, hasMore, hasSeveralCalendars } = await search({ search: "gala" })
    expect([hasMore, hasSeveralCalendars]).toEqual([false, true])
    expect((await search({}, titles.id)).hasSeveralCalendars).toBe(false)
    expect(data.map(({ name, isPrivate }) => [name, isPrivate])).toEqual([
      ["Gala of old", false],
      ["Gala plot", true],
      ["Gala ambush", true],
      ["Gala feast", false],
      ["Gala to come", true]
    ])
    expect(data[3]).toEqual({
      type: "event",
      id: feast.id,
      name: "Gala feast",
      isPrivate: false,
      event: {
        date: { day: 3, month: 1, year: 12 },
        writtenDate: "3 Secundo 12",
        repeats: false,
        isOrphaned: false,
        calendar: { id: tides.id, shortId: tides.short_id, name: tides.name }
      }
    })
    expect(data[1]!.color).toBe("violet")
  })

  it("finds the titles that the app's own search finds", async () => {
    const found = await Promise.all(
      SEARCHES.map((text) => names({ search: text }, titles.id).then((list) => list.toSorted()))
    )
    const expected = SEARCHES.map((text) =>
      TITLES.filter((title) => toSearchText(title).includes(toSearchText(text))).toSorted()
    )
    expect(Object.fromEntries(SEARCHES.map((text, index) => [text, found[index]]))).toEqual(
      Object.fromEntries(SEARCHES.map((text, index) => [text, expected[index]]))
    )
  })

  it("sends 50 events at a time, in order and without repeats", async () => {
    const long = await createCalendar(world.id)
    const { error } = await admin.from("calendar_events").insert(
      Array.from({ length: 101 }, (_, index) => ({
        title: `Watch ${index}`,
        calendar_id: long.id,
        start_date: { day: 1, month: 0, year: 101 - index }
      }))
    )
    expect(error).toBeNull()

    const pages = await Promise.all([1, 2, 3, 4].map((page) => search({ search: "watch", page })))
    expect(pages.map(({ data, hasMore }) => [data.length, hasMore])).toEqual([
      [50, true],
      [50, true],
      [1, false],
      [0, false]
    ])
    expect(pages.flatMap(({ data }) => data.map(({ name }) => name))).toEqual(
      Array.from({ length: 101 }, (_, index) => `Watch ${100 - index}`)
    )
  })

  it("is refused to the signed out, finds nothing in another's world, and checks the request", async () => {
    const path = `/api/worlds/${world.id}/events`
    expect((await call(null, "GET", path)).status).toBe(403)

    const elsewhere = await call(other, "GET", path)
    expect(elsewhere.status).toBe(200)
    expect(elsewhere.body).toEqual({ data: [], hasMore: false, hasSeveralCalendars: false })

    for (const query of ["page=0", "page=two", "search=a&search=b"]) {
      const { status, body } = await call(gm, "GET", `${path}?${query}`)
      expect(status, query).toBe(401)
      expect(body.data.errors[0].path, query).toEqual([query.split("=")[0]])
    }
    expect((await call(gm, "GET", "/api/worlds/none/events")).status).toBe(401)
  })
})
