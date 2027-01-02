import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, getMethod, getQuery, readBody, type H3Event } from "h3"
import { CharacterRelationships } from "#components"
import type { Character } from "@@/models/Characters"
import { RELATIONSHIPS_MAX, type EventSearchPage, type Relationship } from "@@/models/Relationships"
import { useToast } from "~/components/ui/toast"
import { allByTestId, byTestId, text } from "../../helpers"

const requests: { route: string; body?: unknown }[] = []
let failure: { statusCode: number; data?: object } | null = null
let loadFailure = false
let loads = 0

const mira: Character = { id: 7, shortId: "mira", name: "Mira Voss", hidden: false, worldId: 3 }
const tobin: Character = { id: 9, shortId: "tobin", name: "Tobin Sel", hidden: true }
const ilse: Character = { id: 8, shortId: "ilse", name: "Ilse Voss", hidden: false }
let people: Character[] = []

const stored = (): Relationship[] => [
  {
    id: 1,
    name: "big sister",
    hidden: false,
    target: { type: "character", id: 8, shortId: "ilse", name: "Ilse Voss", isPrivate: false }
  },
  {
    id: 2,
    name: "supporter",
    hidden: true,
    target: { type: "category", id: 4, name: "rebels", color: "violet", isPrivate: true }
  },
  {
    id: 3,
    name: "aunt",
    hidden: false,
    target: { type: "character", id: 9, shortId: "tobin", name: "Tobin Sel", isPrivate: true }
  }
]

const storedEvents = (): Relationship[] => [
  event(4, "witness", "Wreck", { isPrivate: false }),
  event(5, "wounded", "Siege", { isPrivate: true }),
  event(6, "signatory", "Pact", { isPrivate: true }, true)
]
function event(
  id: number,
  name: string,
  title: string,
  target: Partial<Relationship["target"]>,
  isOrphaned = false
): Relationship {
  return {
    id,
    name,
    hidden: false,
    target: {
      type: "event",
      id,
      name: title,
      isPrivate: false,
      ...target,
      event: {
        date: { day: id, month: 0, year: 1204 },
        writtenDate: `${id} Frost 1204`,
        repeats: false,
        isOrphaned,
        calendar: { id: 9, shortId: "tides", name: "Tides" }
      }
    }
  }
}

async function answer(event: H3Event) {
  const route = `${getMethod(event)} ${event.path.replace("/_/", "/")}`
  const body = getMethod(event) === "DELETE" ? undefined : await readBody(event)
  requests.push({ route, body })
  if (failure) throw createError(failure)
  if (route.startsWith("DELETE")) return null
  const id = Number(event.path.match(/relationships\/(\d+)/)?.[1] ?? 20)
  const target = body.target && {
    ...body.target,
    name: { category: "rebels", event: "Siege", character: "Tobin Sel" }[
      body.target.type as string
    ],
    isPrivate: true,
    ...(body.target.type === "event" && { event: storedEvents()[1]!.target.event })
  }
  return {
    ...[...stored(), ...storedEvents()].find((other) => other.id === id),
    id,
    ...body,
    ...(target && { target })
  }
}
registerEndpoint("/api/characters/7/relationships", { method: "POST", handler: answer })
for (const id of [1, 2, 3, 4, 5, 6]) {
  registerEndpoint(`/api/characters/relationships/${id}`, { method: "PATCH", handler: answer })
  registerEndpoint(`/api/characters/relationships/${id}`, { method: "DELETE", handler: answer })
}
registerEndpoint("/api/characters/query", () => {
  loads++
  if (loadFailure) throw createError({ statusCode: 500 })
  return { data: people }
})
registerEndpoint("/api/worlds/3/character-categories", () => ({
  data: [{ id: 4, name: "rebels", color: "violet", hidden: true }]
}))

let worldEvents: (search: string, page: number) => EventSearchPage
const searches: string[] = []
registerEndpoint("/api/worlds/3/events", (event) => {
  const { search, page } = getQuery(event)
  searches.push(`${search}:${page}`)
  return worldEvents(String(search), Number(page))
})

let wrapper: Awaited<ReturnType<typeof mountList>>
async function mountList(relationships = stored(), readOnly = false, maps?: Character["maps"]) {
  const mounted = await mountSuspended(CharacterRelationships, {
    props: {
      character: { ...mira, maps },
      readOnly,
      modelValue: relationships,
      "onUpdate:modelValue": (value: Relationship[]) => void mounted.setProps({ modelValue: value })
    },
    attachTo: document.body
  })
  wrapper = mounted
  return mounted
}

const part = (row: HTMLElement, name: string) =>
  text(row.querySelector(`[data-testid="character-relationship-${name}"]`))
const rows = () =>
  allByTestId("character-relationship").map((row) => `${part(row, "target")}: ${part(row, "name")}`)
const tab = (kind: string) => byTestId(`character-relationships-tab-${kind}`)
const openTab = async (kind: string) => {
  tab(kind)!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }))
  await flushPromises()
}
const pickTab = async (kind: string) => {
  byTestId(`character-relationship-tab-${kind}`)!.dispatchEvent(
    new MouseEvent("mousedown", { bubbles: true })
  )
  await flushPromises()
}
const field = () => byTestId<HTMLInputElement>("character-relationship-field")!
const search = () => byTestId<HTMLInputElement>("character-relationship-search")!
const options = () => allByTestId("character-relationship-option").map((option) => text(option))

async function click(element: HTMLElement | null | undefined) {
  element!.click()
  await flushPromises()
}
async function type(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event("input"))
  await flushPromises()
}
async function press(key: string) {
  search().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }))
  await flushPromises()
}
async function openMenu(index: number, item: string) {
  allByTestId("character-relationship-menu")[index]!.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Enter", bubbles: true })
  )
  await flushPromises()
  await click(byTestId(`character-relationship-${item}`))
}
async function openAdd() {
  await click(byTestId("character-relationship-add"))
  await vi.waitFor(() => expect(options().length).toBeGreaterThan(0))
}
async function save() {
  byTestId("character-relationship-form")!.dispatchEvent(new Event("submit", { cancelable: true }))
  await flushPromises()
}

beforeEach(() => {
  requests.length = 0
  failure = null
  loadFailure = false
  loads = 0
  searches.length = 0
  worldEvents = (search) => ({
    data: storedEvents()
      .slice(0, 2)
      .map(({ target }) => target)
      .filter(({ name }) => name.toLowerCase().includes(search)),
    hasMore: false,
    hasSeveralCalendars: false
  })
  people = [tobin, mira, ilse]
})
afterEach(() => {
  wrapper?.unmount()
  useToast().dismiss()
  document.body.innerHTML = ""
})

describe("the relationships of a character", () => {
  it("shows them in order, with one mark at most", async () => {
    await mountList()
    expect(rows()).toEqual(["Ilse Voss: big sister", "Rebels: supporter", "Tobin Sel: aunt"])
    expect(
      allByTestId("character-relationship").map((row) => part(row, "mark") || undefined)
    ).toEqual([undefined, "Hidden from visitors", "Private character"])
    expect(document.querySelector('a[href="/my/characters/8"]')).not.toBeNull()
    expect(loads).toBe(0)
  })

  it("lists the characters first, and the events in their own tab", async () => {
    const [ilseFirst, ...others] = stored()
    await mountList([ilseFirst!, ...storedEvents(), ...others])
    expect([text(tab("characters")), text(tab("events"))]).toEqual(["Characters (3)", "Events (3)"])
    expect(rows()).toEqual(["Ilse Voss: big sister", "Rebels: supporter", "Tobin Sel: aunt"])

    await openTab("events")
    expect(rows()).toEqual(["Wreck: witness", "Siege: wounded", "Pact: signatory"])
    const shown = allByTestId("character-relationship")
    expect(shown.map((row) => part(row, "date"))).toEqual([
      "4 Frost 1204",
      "5 Frost 1204",
      "6 Frost 1204, no longer in the calendar"
    ])
    expect(shown.map((row) => part(row, "mark") || undefined)).toEqual([
      undefined,
      "Private event",
      undefined
    ])
    expect(shown.map((row) => row.querySelector("a")!.getAttribute("href"))).toEqual([
      "/my/calendars/9?day=4&month=0&year=1204",
      "/my/calendars/9?day=5&month=0&year=1204",
      "/my/calendars/9/events/orphans"
    ])
  })

  it("has no tabs for one kind alone, and counts what visitors see", async () => {
    await mountList(storedEvents())
    expect(tab("events")).toBeNull()
    expect(rows()).toHaveLength(3)
    wrapper.unmount()

    await mountList([...stored().slice(0, 1), ...storedEvents().slice(0, 1)], true)
    expect([text(tab("characters")), text(tab("events"))]).toEqual(["Characters (1)", "Events (1)"])
    await openTab("events")
    expect(document.querySelector("a")!.getAttribute("href")).toBe(
      "/calendars/tides?day=4&month=0&year=1204"
    )
  })

  it("stays in the tab of what was edited, deleted or added", async () => {
    await mountList([...stored(), ...storedEvents()])
    await openTab("events")
    await openMenu(0, "edit")
    await vi.waitFor(() => expect(field()?.value).toBe("witness"))
    await save()
    await vi.waitFor(() => expect(document.activeElement?.id).toBe("relationship-menu-4"))

    await openMenu(0, "delete")
    await vi.waitFor(() => expect(byTestId("character-delete-dialog")).not.toBeNull())
    byTestId("character-delete-dialog")!.dispatchEvent(new Event("submit", { cancelable: true }))
    await vi.waitFor(() => expect(rows()).toEqual(["Siege: wounded", "Pact: signatory"]))
    expect(text(tab("events"))).toBe("Events (2)")
    await vi.waitFor(() => expect(document.activeElement?.id).toBe("relationship-add"))

    await openAdd()
    await pickTab("characters")
    await vi.waitFor(() => expect(options()).toHaveLength(3))
    await click(allByTestId("character-relationship-option")[1])
    await type(field(), "aunt")
    await save()
    await vi.waitFor(() => expect(text(tab("characters"))).toBe("Characters (4)"))
    expect(rows()).toHaveLength(4)
  })

  it("shows the list alone once the last event is deleted", async () => {
    await mountList([...stored(), storedEvents()[0]!])
    await openTab("events")
    await openMenu(0, "delete")
    await vi.waitFor(() => expect(byTestId("character-delete-dialog")).not.toBeNull())
    byTestId("character-delete-dialog")!.dispatchEvent(new Event("submit", { cancelable: true }))
    await vi.waitFor(() => expect(rows()).toHaveLength(3))
    expect(tab("characters")).toBeNull()
  })

  it("has nothing to edit when it is read only, and draws nothing when empty", async () => {
    await mountList(stored().slice(0, 1), true)
    expect(rows()).toEqual(["Ilse Voss: big sister"])
    expect(document.querySelector('a[href="/characters/ilse"]')).not.toBeNull()
    for (const id of ["menu", "add"]) {
      expect(byTestId(`character-relationship-${id}`), id).toBeNull()
    }
    wrapper.unmount()
    await mountList([], true)
    expect(byTestId("character-relationships")).toBeNull()
  })

  it("says what to add when there is none", async () => {
    await mountList([])
    expect(text(byTestId("character-relationships-empty"))).toBe(
      "Who matters to Mira Voss? Add a character, a category or an event."
    )
    expect(byTestId("character-relationship-add")).not.toBeNull()
  })

  it("leads to the maps the character is on, even without a relationship", async () => {
    const maps = [
      { id: 5, shortId: "crew", name: "Crew", hidden: false },
      { id: 6, shortId: "port", name: "Port-Bas", hidden: true }
    ]
    const links = () =>
      [...byTestId("character-maps")!.querySelectorAll("a")].map((a) => a.getAttribute("href"))
    await mountList([], false, maps)
    expect(text(byTestId("character-maps"))).toBe("On the maps Crew, Port-Bas")
    expect(links()).toEqual(["/my/maps/5", "/my/maps/6"])
    expect(byTestId("character-maps")!.querySelectorAll('[aria-label="Private"]')).toHaveLength(1)
    wrapper.unmount()

    await mountList([], true, maps.slice(0, 1))
    expect(text(byTestId("character-maps"))).toBe("On the map Crew")
    expect(byTestId("character-relationships")!.querySelector("ul")).toBeNull()
    expect(links()).toEqual(["/maps/crew"])
  })

  it("adds one towards a character, found by name", async () => {
    await mountList()
    await openAdd()
    await vi.waitFor(() => expect(document.activeElement).toBe(search()))
    expect(options()).toEqual(["Ilse Voss", "Tobin Sel Private", "Rebels Category Private"])
    expect(field()).toBeNull()
    expect(byTestId<HTMLButtonElement>("character-relationship-save")!.disabled).toBe(true)

    await type(search(), "tob")
    expect(options()).toEqual(["Tobin Sel Private"])
    await press("Enter")
    expect(text(byTestId("character-relationship-chosen"))).toContain("Tobin Sel")
    expect(text(byTestId("character-relationship-private"))).toBe(
      "This character is private, so only you will see this relationship."
    )
    await vi.waitFor(() => expect(document.activeElement).toBe(field()))
    expect(document.body.textContent).toContain("To Mira Voss, Tobin Sel is")

    await type(field(), " aunt ")
    await click(byTestId("character-relationship-hidden"))
    await save()
    expect(requests).toEqual([
      {
        route: "POST /api/characters/7/relationships",
        body: { target: { type: "character", id: 9 }, name: "aunt", color: null, hidden: true }
      }
    ])
    await vi.waitFor(() => expect(rows()).toHaveLength(4))
    expect(rows()[3]).toBe("Tobin Sel: aunt")
    await vi.waitFor(() => expect(byTestId("character-relationship-form")).toBeNull())
    await vi.waitFor(() => expect(document.activeElement?.id).toBe("relationship-add"))
  })

  it("turns the question around for a category", async () => {
    await mountList()
    await openAdd()
    await press("ArrowUp")
    await press("Enter")
    expect(document.body.textContent).toContain("To Rebels, Mira Voss is")
    expect(text(byTestId("character-relationship-private"))).toBe(
      "This category is private, so only you will see this relationship."
    )
  })

  it("adds one during an event, searched on the server", async () => {
    await mountList()
    await openAdd()
    expect(searches).toEqual([])
    await pickTab("events")
    await vi.waitFor(() =>
      expect(options()).toEqual(["Wreck4 Frost 1204", "Siege5 Frost 1204 Private"])
    )
    expect(byTestId("character-relationship-calendar")).toBeNull()

    await type(search(), "sieg")
    await press("Enter")
    expect(byTestId("character-relationship-chosen")).toBeNull()
    await vi.waitFor(() => expect(options()).toEqual(["Siege5 Frost 1204 Private"]))
    expect(searches).toEqual([":1", "sieg:1"])
    await press("Enter")
    expect(text(byTestId("character-relationship-chosen"))).toContain("Siege 5 Frost 1204")
    expect(document.body.textContent).toContain('During "Siege", Mira Voss is')
    expect(text(byTestId("character-relationship-private"))).toBe(
      "Visitors do not see this event, so they will not see this relationship."
    )

    await type(field(), "wounded")
    await save()
    expect(requests).toEqual([
      {
        route: "POST /api/characters/7/relationships",
        body: { target: { type: "event", id: 5 }, name: "wounded", color: null, hidden: false }
      }
    ])
    await vi.waitFor(() => expect(text(tab("events"))).toBe("Events (1)"))
    expect(rows()).toEqual(["Siege: wounded"])
  })

  it("names the calendars when the world has several, and follows the arrow keys across them", async () => {
    const [wreck, siege] = storedEvents().map(({ target }) => target)
    const other = {
      ...siege!,
      event: { ...siege!.event!, calendar: { id: 10, shortId: "e", name: "Elves" } }
    }
    worldEvents = () => ({ data: [wreck!, other], hasMore: false, hasSeveralCalendars: true })
    await mountList()
    await openAdd()
    await pickTab("events")
    await vi.waitFor(() => expect(options()).toHaveLength(2))
    expect(allByTestId("character-relationship-calendar").map(text)).toEqual(["Tides", "Elves"])
    await press("ArrowDown")
    const active = document.getElementById(search().getAttribute("aria-activedescendant")!)
    expect(text(active)).toContain("Siege")
    await press("Enter")
    expect(text(byTestId("character-relationship-chosen"))).toContain("Siege")
  })

  it("leads to the calendars when the world has no events, and can try again", async () => {
    worldEvents = () => {
      throw createError({ statusCode: 500 })
    }
    await mountList()
    await openAdd()
    await pickTab("events")
    await vi.waitFor(() => expect(byTestId("character-relationship-retry")).not.toBeNull())
    expect(document.body.textContent).toContain("Error: the events could not be loaded.")
    worldEvents = () => ({ data: [], hasMore: false, hasSeveralCalendars: false })
    await click(byTestId("character-relationship-retry"))
    await vi.waitFor(() =>
      expect(text(byTestId("character-relationship-none"))).toBe(
        "This world has no events to choose from. Add some to its calendars."
      )
    )
    expect(byTestId("character-relationship-none")!.querySelector("a")!.getAttribute("href")).toBe(
      "/my/worlds/3"
    )
  })

  it("starts on the events when they are shown, and when another one is to be chosen", async () => {
    await mountList([...stored(), ...storedEvents()])
    await openTab("events")
    await click(byTestId("character-relationship-add"))
    await vi.waitFor(() => expect(options()).toHaveLength(2))
    await click(byTestId("character-relationship-cancel"))
    await vi.waitFor(() => expect(byTestId("character-relationship-form")).toBeNull())

    await openMenu(0, "edit")
    await vi.waitFor(() => expect(field()?.value).toBe("witness"))
    await click(byTestId("character-relationship-change"))
    await vi.waitFor(() => expect(options()).toHaveLength(2))
    expect(document.activeElement).toBe(search())
  })

  it("says when no name matches, and lets the target be changed", async () => {
    await mountList()
    await openAdd()
    await type(search(), "nobody")
    expect(text(byTestId("character-relationship-none"))).toBe("Nothing has this name.")
    await type(search(), "ilse")
    await click(allByTestId("character-relationship-option")[0])
    await type(field(), "sister")
    await click(byTestId("character-relationship-change"))
    expect(options()).toHaveLength(3)
    expect(document.activeElement).toBe(search())

    await click(allByTestId("character-relationship-option")[1])
    expect(field().value).toBe("sister")
  })

  it("draws 50 targets, then 50 more", async () => {
    people = Array.from({ length: 120 }, (_, id) => ({
      ...ilse,
      id: id + 100,
      name: `Sailor ${id}`
    }))
    await mountList()
    await openAdd()
    expect(options()).toHaveLength(50)
    await click(byTestId("character-relationship-more"))
    expect(options()).toHaveLength(100)
    await click(byTestId("character-relationship-more"))
    expect(options()).toHaveLength(121)
    expect(byTestId("character-relationship-more")).toBeNull()
  })

  it("loads the targets again after a failure, and only once after that", async () => {
    loadFailure = true
    await mountList()
    await click(byTestId("character-relationship-add"))
    await vi.waitFor(() => expect(byTestId("character-relationship-retry")).not.toBeNull())
    expect(document.body.textContent).toContain("Error: the characters could not be loaded.")
    loadFailure = false
    await click(byTestId("character-relationship-retry"))
    await vi.waitFor(() => expect(options()).toHaveLength(3))

    const before = loads
    await click(byTestId("character-relationship-cancel"))
    await vi.waitFor(() => expect(byTestId("character-relationship-form")).toBeNull())
    await openAdd()
    expect(loads).toBe(before)
  })

  it("edits one, and gives the focus back to its menu", async () => {
    await mountList()
    await openMenu(0, "edit")
    await vi.waitFor(() => expect(field()?.value).toBe("big sister"))
    await vi.waitFor(() => expect(document.activeElement).toBe(field()))
    await type(field(), "older sister")
    await save()
    expect(requests).toEqual([
      {
        route: "PATCH /api/characters/relationships/1",
        body: {
          target: { type: "character", id: 8 },
          name: "older sister",
          color: null,
          hidden: false
        }
      }
    ])
    await vi.waitFor(() => expect(rows()[0]).toContain("older sister"))
    await vi.waitFor(() => expect(document.activeElement?.id).toBe("relationship-menu-1"))
  })

  it("asks for a colour once the target is chosen, and can clear it", async () => {
    const color = () => document.querySelector<HTMLElement>('[id$="-color"]')
    const choose = async (name: string) => {
      color()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
      await flushPromises()
      const choice = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
        (option) => text(option) === name
      )!
      choice.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
      await flushPromises()
      expect(text(color())).toBe(name)
    }
    await mountList()
    await openAdd()
    expect(color()).toBeNull()
    await click(byTestId("character-relationship-cancel"))
    await vi.waitFor(() => expect(byTestId("character-relationship-form")).toBeNull())

    for (const [from, to, sent] of [
      ["No colour", "Red", "red"],
      ["Red", "No colour", null]
    ] as const) {
      await openMenu(0, "edit")
      await vi.waitFor(() => expect(text(color())).toBe(from))
      expect(text(document.querySelector(`label[for="${color()!.id}"]`))).toBe("Colour on maps")
      await choose(to)
      await save()
      expect(requests.at(-1)!.body).toMatchObject({ name: "big sister", color: sent })
      await vi.waitFor(() => expect(byTestId("character-relationship-form")).toBeNull())
    }
  })

  it("shows a hidden one to visitors from its menu", async () => {
    await mountList()
    await openMenu(1, "toggle")
    await vi.waitFor(() =>
      expect(text(allByTestId("character-relationship-mark")[0])).toBe("Private category")
    )
    expect(requests).toEqual([
      { route: "PATCH /api/characters/relationships/2", body: { hidden: false } }
    ])
  })

  it("asks before deleting, then gives the focus to the add button", async () => {
    await mountList()
    await openMenu(1, "delete")
    await vi.waitFor(() => expect(byTestId("character-delete-dialog")).not.toBeNull())
    expect(document.body.textContent).toContain(
      '"supporter", towards Rebels, will be deleted. You cannot undo this.'
    )
    expect(requests).toEqual([])

    byTestId("character-delete-dialog")!.dispatchEvent(new Event("submit", { cancelable: true }))
    await vi.waitFor(() => expect(rows()).toEqual(["Ilse Voss: big sister", "Tobin Sel: aunt"]))
    expect(requests).toEqual([{ route: "DELETE /api/characters/relationships/2", body: undefined }])
    await vi.waitFor(() => expect(document.activeElement?.id).toBe("relationship-add"))
  })

  it("stops at the most a character can have", async () => {
    await mountList(
      Array.from({ length: RELATIONSHIPS_MAX }, (_, id) => ({ ...stored()[0]!, id: id + 1 }))
    )
    expect(byTestId("character-relationship-add")).toBeNull()
    expect(text(byTestId("character-relationships-full"))).toBe(
      "A character has 50 relationships at most."
    )
  })

  it("keeps the dialog and its text when the save fails", async () => {
    await mountList()
    await openMenu(0, "edit")
    await vi.waitFor(() => expect(field()).not.toBeNull())
    await type(field(), "older sister")
    failure = { statusCode: 500 }
    await save()
    await vi.waitFor(() =>
      expect(text(byTestId("character-relationship-error"))).toBe(
        "Error: The relationship could not be saved. Try again."
      )
    )
    expect(field().value).toBe("older sister")

    failure = { statusCode: 401, data: { errors: [{ path: [], code: "too_many_rows" }] } }
    await save()
    await vi.waitFor(() =>
      expect(text(byTestId("character-relationship-error"))).toBe(
        "Error: A character has 50 relationships at most."
      )
    )
  })

  it("tells a banned account why nothing is saved", async () => {
    failure = { statusCode: 403, data: { errors: [{ path: [], code: "account_banned" }] } }
    await mountList()
    await openMenu(0, "edit")
    await vi.waitFor(() => expect(field()).not.toBeNull())
    await save()
    await vi.waitFor(() => expect(useToast().toasts.value).toHaveLength(1))
    expect(byTestId("character-relationship-error")).toBeNull()
    expect(field().value).toBe("big sister")
  })
})
