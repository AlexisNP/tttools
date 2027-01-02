import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  mockComponent,
  mockNuxtImport,
  mountSuspended,
  registerEndpoint
} from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, getMethod, getQuery, readBody, type H3Event } from "h3"
import { MAP_ITEMS_MAX, type MapItem, type RelationshipMap } from "@@/models/RelationshipMaps"
import type { EventSearchPage, RelationshipTarget } from "@@/models/Relationships"
import { useToast } from "~/components/ui/toast"
import MapPage from "~/pages/my/maps/[id].vue"
import { claims, GM_ID, OTHER_USER_ID } from "../../fixtures"
import { allByTestId, byTestId, text } from "../../helpers"

const { user, canvas } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return {
    user: ref<Record<string, unknown> | null>(null),
    canvas: { current: undefined as unknown as Canvas, arranged: 0 }
  }
})
interface Canvas {
  props: { items: MapItem[]; relationships: { id: number }[]; selected?: string; canUndo: boolean }
  emit: (name: string, value: unknown) => void
}
mockNuxtImport("useSupabaseUser", () => () => user)
mockComponent("MapCanvas", async () => {
  const { defineComponent, h } = await import("vue")
  return defineComponent({
    props: { items: Array, relationships: Array, selected: String, canUndo: Boolean },
    emits: ["select", "moved", "arranged", "undo", "link"],
    setup(props, { emit, expose }) {
      expose({ arrange: () => canvas.arranged++ })
      canvas.current = { props, emit } as unknown as Canvas
      return () => h("div", { "data-testid": "canvas" })
    }
  })
})

const target = (id: number, name: string, isPrivate = false): RelationshipTarget => ({
  type: "character",
  id,
  shortId: `c${id}`,
  name,
  isPrivate
})
const ilse = target(1, "Ilse")
const mira = target(2, "Mira")
const rebels: RelationshipTarget = { type: "category", id: 1, name: "rebels", isPrivate: false }
const siege = (isOrphaned = false): RelationshipTarget => ({
  type: "event",
  id: 1,
  name: "Siege",
  isPrivate: isOrphaned,
  event: {
    date: { day: 12, month: 0, year: 1204 },
    writtenDate: "12 Frost 1204",
    repeats: true,
    isOrphaned,
    calendar: { id: 9, shortId: "tides", name: "Tides" }
  }
})
const at = (target: RelationshipTarget, x = 0): MapItem => ({ target, x, y: 0 })
const world = { id: 7, name: "Léïm", gmId: GM_ID, state: "published" as const }
const people = (count: number) =>
  Array.from({ length: count }, (_, index) => at(target(index + 1, `P${index + 1}`)))

let stored: RelationshipMap
let failing = false
const requests: { route: string; body?: unknown }[] = []
const answer =
  (result: (body: Record<string, unknown>) => unknown) =>
  async (event: H3Event): Promise<unknown> => {
    const method = getMethod(event)
    const body = method === "DELETE" ? undefined : await readBody(event)
    requests.push({ route: `${method} ${event.path.replace("/_/", "/")}`, body })
    if (failing) throw createError({ statusCode: 500 })
    return result(body)
  }
registerEndpoint("/api/maps/query", () => ({ data: stored }))
registerEndpoint("/api/characters/query", () => ({
  data: [
    { id: 1, shortId: "c1", name: "Ilse", hidden: false },
    { id: 2, shortId: "c2", name: "Mira", hidden: false },
    { id: 3, shortId: "c3", name: "Joss", hidden: true }
  ]
}))
registerEndpoint("/api/worlds/7/character-categories", () => ({
  data: [{ id: 1, name: "rebels", color: "violet" }]
}))
for (const id of [1, 2]) {
  registerEndpoint(`/api/characters/${id}/relationships`, {
    method: "POST",
    handler: answer((body) => ({
      ...body,
      id: 20,
      target: { ...(body.target as object), name: "x" }
    }))
  })
}

let worldEvents: (search: string, page: number) => EventSearchPage
registerEndpoint("/api/worlds/7/events", (event) => {
  const { search, page } = getQuery(event)
  return worldEvents(String(search), Number(page))
})
const listed = (...targets: RelationshipTarget[]): EventSearchPage => ({
  data: targets,
  hasMore: false,
  hasSeveralCalendars: false
})

let mounted: { unmount: () => void } | undefined
let nextId = 500
async function mountPage(overrides: Partial<RelationshipMap> = {}) {
  const id = ++nextId
  stored = {
    id,
    shortId: `m${id}`,
    name: "Crew and rivals",
    hidden: false,
    world,
    items: [at(ilse), at(mira, 300), at(rebels, 600)],
    relationships: [
      { id: 1, name: "big sister", hidden: false, sourceId: 2, target: ilse },
      { id: 2, name: "supporter", hidden: true, sourceId: 1, target: rebels }
    ],
    ...overrides
  }
  registerEndpoint(`/api/maps/${id}/items`, { method: "PUT", handler: answer(() => null) })
  registerEndpoint(`/api/maps/${id}`, {
    method: "PATCH",
    handler: answer((body) => ({ ...stored, ...body }))
  })
  registerEndpoint(`/api/maps/${id}`, { method: "DELETE", handler: answer(() => null) })
  mounted = await mountSuspended(MapPage, { route: `/my/maps/${id}`, attachTo: document.body })
  if (stored.items!.length) await vi.waitFor(() => expect(byTestId("canvas")).not.toBeNull())
  return id
}

const click = async (element: HTMLElement | null | undefined) => {
  element!.click()
  await flushPromises()
}
const type = async (element: HTMLInputElement | null, value: string) => {
  element!.value = value
  element!.dispatchEvent(new Event("input"))
  await flushPromises()
}
const submit = async (testId: string) => {
  byTestId(testId)!.dispatchEvent(new Event("submit", { cancelable: true }))
  await flushPromises()
}
const send = async (name: string, value: unknown) => {
  canvas.current.emit(name, value)
  await flushPromises()
}
const rows = () =>
  allByTestId("character-relationship").map((row) =>
    [...row.querySelectorAll("p")].map(text).join(", ")
  )
const arrows = () => canvas.current.props.relationships.map(({ id }) => id)

beforeEach(() => {
  user.value = claims(GM_ID)
  requests.length = 0
  canvas.arranged = 0
  failing = false
  worldEvents = () => listed()
})
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  useToast().dismiss()
  document.body.innerHTML = ""
})

describe("the editor of a relationship map", () => {
  it("shows its name, its status and what is on it", async () => {
    await mountPage()
    expect(text(byTestId("map-name"))).toBe("Crew and rivals")
    expect(text(byTestId("map-status"))).toBe("Public")
    expect(text(byTestId("map-count"))).toBe("3 items")
    expect(text(byTestId("map-saving"))).toBe("Moves are saved automatically.")
    expect(byTestId("map-panel")).toBeNull()
  })

  it("gives a link only when others can open the map", async () => {
    await mountPage()
    expect(byTestId("map-copy-link")).not.toBeNull()
    for (const [overrides, status] of [
      [{ hidden: true }, "Private"],
      [{ world: { ...world, state: "draft" as const } }, "Public once Léïm is public"]
    ] as const) {
      mounted!.unmount()
      document.body.innerHTML = ""
      await mountPage(overrides)
      expect(text(byTestId("map-status"))).toBe(status)
      expect(byTestId("map-copy-link")).toBeNull()
    }
  })

  it("is not found by another account", async () => {
    user.value = claims(OTHER_USER_ID)
    stored = { id: 1, shortId: "m", name: "Secret crew", hidden: false, world }
    mounted = await mountSuspended(MapPage, { route: "/my/maps/499", attachTo: document.body })
    expect(byTestId("map-not-found")).not.toBeNull()
    expect(document.body.textContent).not.toContain("Secret crew")
  })

  it("saves a move, and offers to try again when it fails", async () => {
    const id = await mountPage()
    failing = true
    await send("moved", [at(ilse, 50), at(mira, 300), at(rebels, 600)])
    expect(text(byTestId("map-saving"))).toBe("Saving")
    await vi.waitFor(() => expect(text(byTestId("map-saving"))).toBe("Not saved"), 3000)
    failing = false
    await click(byTestId("map-saving-retry"))
    await vi.waitFor(() => expect(text(byTestId("map-saving"))).toBe("Saved"))
    expect(requests).toHaveLength(2)
    expect(requests[1]).toMatchObject({
      route: `PUT /api/maps/${id}/items`,
      body: { items: [{ target: { type: "character", id: 1 }, x: 50, y: 0 }, {}, {}] }
    })
  })

  it("shows the relationships of the chosen character, and why a category has none", async () => {
    await mountPage()
    await send("select", "character-1")
    expect(rows()).toEqual(["Rebels, supporter, Hidden from visitors"])
    expect(document.querySelector('a[href="/my/characters/1"]')).not.toBeNull()

    await send("select", "category-1")
    expect(text(byTestId("map-panel-note"))).toContain("not the other way round")
    for (const id of ["character-relationship-add", "map-panel-see"]) {
      expect(byTestId(id), id).toBeNull()
    }
    await click(byTestId("map-panel-close"))
    expect(byTestId("map-panel")).toBeNull()
    expect(canvas.current.props.selected).toBeUndefined()
  })

  it("shows the date of the chosen event, and the way to its day", async () => {
    await mountPage({ items: [at(ilse), at(siege())] })
    await send("select", "event-1")
    expect([...byTestId("map-panel-event")!.querySelectorAll("p")].map(text)).toEqual([
      "12 Frost 1204",
      "Repeats",
      "Tides"
    ])
    expect(text(byTestId("map-panel-note"))).toContain("with this event")
    expect(byTestId("map-panel-lost")).toBeNull()
    expect(byTestId("character-relationship-add")).toBeNull()
    expect(text(byTestId("map-panel-see"))).toBe("See on the calendar")
    expect(byTestId("map-panel-see")!.getAttribute("href")).toBe(
      "/my/calendars/9?day=12&month=0&year=1204"
    )
    await click(byTestId("map-panel-remove"))
    expect(canvas.current.props.items.map(({ target }) => target.name)).toEqual(["Ilse"])
  })

  it("says when the date of an event no longer exists, and where to fix it", async () => {
    await mountPage({ items: [at(ilse), at(siege(true))] })
    await send("select", "event-1")
    expect(text(byTestId("map-panel-lost"))).toBe(
      "This date no longer exists in the calendar. Visitors do not see this event."
    )
    expect(text(byTestId("map-panel-see"))).toBe("Fix the date")
    expect(byTestId("map-panel-see")!.getAttribute("href")).toBe("/my/calendars/9/events/orphans")
  })

  it("lists the characters and the events of a character in two tabs", async () => {
    await mountPage({
      items: [at(ilse), at(mira), at(siege())],
      relationships: [
        { id: 1, name: "sister", hidden: false, sourceId: 1, target: mira },
        { id: 2, name: "strategist", hidden: false, sourceId: 1, target: siege() }
      ]
    })
    await send("select", "character-1")
    expect(rows()).toEqual(["Mira, sister"])
    expect(text(byTestId("character-relationships-tab-events"))).toBe("Events (1)")
  })

  it("adds a relationship from the panel, only towards what is on the map", async () => {
    await mountPage({ relationships: [] })
    await send("select", "character-1")
    expect(text(byTestId("character-relationships-empty"))).toBe(
      "Ilse has no relationship with what is on this map."
    )
    await click(byTestId("character-relationship-add"))
    await vi.waitFor(() =>
      expect(allByTestId("character-relationship-option").map(text)).toEqual([
        "Mira",
        "Rebels Category"
      ])
    )
    await click(allByTestId("character-relationship-option")[0])
    await type(byTestId<HTMLInputElement>("character-relationship-field"), "little sister")
    await submit("character-relationship-form")
    await vi.waitFor(() => expect(rows()).toEqual(["Mira, little sister"]))
    expect(arrows()).toEqual([20])
  })

  it("saves a link on the page of the character the arrow points at", async () => {
    await mountPage({ relationships: [] })
    await send("link", { start: ilse, end: mira })
    await vi.waitFor(() => expect(byTestId("character-relationship-field")).not.toBeNull())
    expect(document.body.textContent).toContain("To Mira, Ilse is")
    expect(byTestId("map-panel")).toBeNull()
    await type(byTestId<HTMLInputElement>("character-relationship-field"), "big sister")
    await submit("character-relationship-form")
    expect(requests[0]).toEqual({
      route: "POST /api/characters/2/relationships",
      body: { target: { type: "character", id: 1 }, name: "big sister", color: null, hidden: false }
    })
    await vi.waitFor(() => expect(arrows()).toEqual([20]))
    expect(canvas.current.props.relationships[0]).toMatchObject({ sourceId: 2, target: { id: 1 } })
  })

  it("keeps the character as the source towards a category", async () => {
    await mountPage()
    await send("link", { start: ilse, end: rebels })
    await vi.waitFor(() => expect(document.body.textContent).toContain("To Rebels, Ilse is"))
  })

  it("asks towards whom when a + is tapped", async () => {
    await mountPage()
    await send("moved", [at(rebels), at(target(3, "Zoé")), at(mira), at(ilse)])
    await send("link", { start: ilse })
    await vi.waitFor(() =>
      expect(allByTestId("character-relationship-option").map(text)).toEqual([
        "Mira",
        "Zoé",
        "Rebels Category"
      ])
    )
    expect(canvas.current.props.selected).toBe("character-1")
  })

  it("takes back an arrangement until something else changes", async () => {
    const xs = () => canvas.current.props.items.map(({ x }) => x)
    const canUndo = () => canvas.current.props.canUndo
    const id = await mountPage()
    const arranged = [at(ilse, 10), at(mira, 20), at(rebels, 30)]
    expect(canUndo()).toBe(false)

    await send("arranged", arranged)
    expect([xs(), canUndo()]).toEqual([[10, 20, 30], true])
    await vi.waitFor(() => expect(requests).toHaveLength(1), 3000)
    expect(requests[0]).toMatchObject({
      route: `PUT /api/maps/${id}/items`,
      body: { items: [{ x: 10 }, { x: 20 }, { x: 30 }] }
    })
    await send("select", "character-1")
    expect(canUndo()).toBe(true)

    await send("undo", undefined)
    expect([xs(), canUndo()]).toEqual([[0, 300, 600], false])

    await send("arranged", arranged)
    await send("moved", [at(ilse, 11), at(mira, 20), at(rebels, 30)])
    expect(canUndo()).toBe(false)
    await send("undo", undefined)
    expect(xs()).toEqual([11, 20, 30])

    await send("arranged", arranged)
    await send("select", "category-1")
    await click(byTestId("map-panel-remove"))
    expect(canUndo()).toBe(false)
  })

  it("arranges the first items once their arrows are there, never the next ones", async () => {
    const sister = { id: 1, name: "sister", hidden: false, sourceId: 2, target: ilse }
    const addAll = async (relationships: (typeof sister)[]) => {
      await click(byTestId("map-empty-add") ?? byTestId("map-add"))
      await vi.waitFor(() => expect(allByTestId("map-add-option").length).toBeGreaterThan(1))
      stored = { ...stored, relationships }
      for (const option of allByTestId("map-add-option").slice(0, 2)) {
        await click(option.querySelector("button"))
      }
      await submit("map-add-form")
      await vi.waitFor(() => expect(byTestId("canvas")).not.toBeNull())
    }
    const saved = (count: number) => vi.waitFor(() => expect(arrows()).toHaveLength(count), 3000)
    const remount = async (overrides: Partial<RelationshipMap>) => {
      mounted!.unmount()
      document.body.innerHTML = ""
      await mountPage({ relationships: [], ...overrides })
    }

    await mountPage({ items: [], relationships: [] })
    await addAll([sister])
    expect(canvas.arranged).toBe(0)
    await saved(1)
    await vi.waitFor(() => expect(canvas.arranged).toBe(1))
    expect(canvas.current.props.canUndo).toBe(false)

    await remount({ items: [at(rebels)] })
    await addAll([sister])
    await saved(1)
    await flushPromises()
    expect(canvas.arranged).toBe(1)

    await remount({ items: [] })
    await addAll([sister])
    await send(
      "moved",
      canvas.current.props.items.map((item) => ({ ...item, x: item.x + 5 }))
    )
    await saved(1)
    await flushPromises()
    expect(canvas.arranged).toBe(1)
  })

  it("removes an item and keeps the relationships", async () => {
    await mountPage()
    await send("select", "character-1")
    await click(byTestId("map-panel-remove"))
    expect(canvas.current.props.items.map(({ target }) => target.name)).toEqual(["Mira", "rebels"])
    expect(byTestId("map-panel")).toBeNull()
    await vi.waitFor(() => expect(requests).toHaveLength(1), 3000)
    expect(requests[0]!.route).toMatch(/^PUT .*items$/)
  })

  it("adds items below the others, then reads their arrows once they are saved", async () => {
    await mountPage({ items: [at(ilse)], relationships: [] })
    await click(byTestId("map-add"))
    const options = () => allByTestId("map-add-option")
    await vi.waitFor(() =>
      expect(options().map(text)).toEqual(["Joss Private", "Mira", "Rebels Category"])
    )
    expect(byTestId<HTMLButtonElement>("map-add-submit")!.disabled).toBe(true)

    await type(byTestId<HTMLInputElement>("map-add-search"), "mir")
    await click(options()[0]!.querySelector("button"))
    await type(byTestId<HTMLInputElement>("map-add-search"), "")
    await click(options()[2]!.querySelector("button"))
    expect(text(byTestId("map-add-submit"))).toBe("Add 2 items")
    stored = {
      ...stored,
      relationships: [{ id: 1, name: "sister", hidden: false, sourceId: 2, target: ilse }]
    }
    await submit("map-add-form")
    expect(canvas.current.props.items.map(({ target, y }) => [target.name, y])).toEqual([
      ["Ilse", 0],
      ["Mira", 220],
      ["rebels", 220]
    ])
    expect(arrows()).toEqual([])
    await vi.waitFor(() => expect(arrows()).toEqual([1]), 3000)
  })

  it("keeps what is ticked from one search to the next, and from one tab to the other", async () => {
    const pact = { ...siege(), id: 2, name: "Pact" }
    worldEvents = (search) =>
      listed(...[siege(), pact].filter(({ name }) => name.toLowerCase().includes(search)))
    await mountPage({ items: [at(ilse)], relationships: [] })
    await click(byTestId("map-add"))
    const options = () => allByTestId("map-add-option")
    const tick = (index: number) => click(options()[index]!.querySelector("button"))
    const openTab = async (kind: string) => {
      byTestId(`map-add-tab-${kind}`)!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }))
      await flushPromises()
    }
    await vi.waitFor(() => expect(options()).toHaveLength(3))
    await tick(1)

    await openTab("events")
    await vi.waitFor(() => expect(options()).toHaveLength(2))
    for (const words of ["sieg", "pac"]) {
      await type(byTestId<HTMLInputElement>("map-add-search"), words)
      await vi.waitFor(() => expect(options()).toHaveLength(1), 3000)
      await vi.waitFor(() => expect(text(options()[0])?.toLowerCase()).toContain(words), 3000)
      await tick(0)
    }
    await openTab("characters")
    expect(
      options().map((row) => row.querySelector("button")!.getAttribute("aria-checked"))
    ).toEqual(["false", "true", "false"])
    expect(text(byTestId("map-add-submit"))).toBe("Add 3 items")
    await submit("map-add-form")
    expect(canvas.current.props.items.map(({ target }) => target.name)).toEqual([
      "Ilse",
      "Mira",
      "Pact",
      "Siege"
    ])
  })

  it("reads on when the first events are all on the map", async () => {
    const pact = { ...siege(), id: 2, name: "Pact" }
    worldEvents = (_, page) => ({ ...listed(page === 1 ? siege() : pact), hasMore: page === 1 })
    await mountPage({ items: [at(ilse), at(siege())], relationships: [] })
    await click(byTestId("map-add"))
    byTestId("map-add-tab-events")!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }))
    await vi.waitFor(() =>
      expect(allByTestId("map-add-option").map(text)).toEqual(["Pact12 Frost 1204"])
    )
    mounted!.unmount()
    document.body.innerHTML = ""

    worldEvents = () => listed(siege())
    await mountPage({ items: [at(ilse), at(siege())], relationships: [] })
    await click(byTestId("map-add"))
    byTestId("map-add-tab-events")!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }))
    await vi.waitFor(() =>
      expect(text(byTestId("map-add-none"))).toBe("All the events of this world are on the map.")
    )
  })

  it("links only to the events of the map, and asks what happened during them", async () => {
    worldEvents = () => {
      throw createError({ statusCode: 500 })
    }
    await mountPage({ items: [at(ilse), at(siege())], relationships: [] })
    await send("link", { start: ilse })
    await vi.waitFor(() =>
      expect(allByTestId("character-relationship-option").map(text)).toEqual(["Siege12 Frost 1204"])
    )
    expect(byTestId("character-relationship-tab-events")).toBeNull()
    await click(byTestId("character-relationship-cancel"))

    await send("link", { start: ilse, end: siege() })
    await vi.waitFor(() => expect(document.body.textContent).toContain('During "Siege", Ilse is'))
  })

  it("offers an image once there is something on the map", async () => {
    await mountPage()
    expect(byTestId("map-download")!.getAttribute("aria-label")).toBe("Download as an image")
    mounted!.unmount()
    document.body.innerHTML = ""
    await mountPage({ items: [], relationships: [] })
    expect(byTestId("map-download")).toBeNull()
  })

  it("invites to add characters when it is empty", async () => {
    await mountPage({ items: [], relationships: [] })
    expect(byTestId("canvas")).toBeNull()
    expect(text(byTestId("map-empty"))).toContain("This map is empty.")
    await click(byTestId("map-empty-add"))
    await vi.waitFor(() => expect(allByTestId("map-add-option")).toHaveLength(4))
  })

  it("takes no more items than a map can hold", async () => {
    await mountPage({ items: people(MAP_ITEMS_MAX).slice(3).concat(at(ilse), at(mira)) })
    await click(byTestId("map-add"))
    await vi.waitFor(() => expect(allByTestId("map-add-option")).toHaveLength(2))
    await click(allByTestId("map-add-option")[0]!.querySelector("button"))
    expect(text(byTestId("map-add-full"))).toBe("A map has 200 items at most.")
    expect(allByTestId("map-add-option")[1]!.querySelector("button")!.disabled).toBe(true)
  })

  it("changes the name and the visibility", async () => {
    const id = await mountPage()
    await click(byTestId("map-details"))
    await vi.waitFor(() => expect(byTestId("map-form")).not.toBeNull())
    await type(byTestId<HTMLInputElement>("map-form-name"), " ")
    expect(byTestId<HTMLButtonElement>("map-form-save")!.disabled).toBe(true)
    await type(byTestId<HTMLInputElement>("map-form-name"), "The crew")
    await click(byTestId("map-form-hidden"))
    await submit("map-form")
    expect(requests).toEqual([
      { route: `PATCH /api/maps/${id}`, body: { name: "The crew", hidden: true } }
    ])
    await vi.waitFor(() => expect(text(byTestId("map-name"))).toBe("The crew"))
    expect(text(byTestId("map-status"))).toBe("Private")
  })

  it("is deleted without saving what was left", async () => {
    const id = await mountPage()
    await send("moved", [at(ilse, 50)])
    await click(byTestId("map-delete"))
    await vi.waitFor(() => expect(byTestId("character-delete-dialog")).not.toBeNull())
    expect(document.body.textContent).toContain('"Crew and rivals" will be deleted.')
    await submit("character-delete-dialog")
    mounted!.unmount()
    mounted = undefined
    await flushPromises()
    expect(requests.map(({ route }) => route)).toEqual([`DELETE /api/maps/${id}`])
  })
})
