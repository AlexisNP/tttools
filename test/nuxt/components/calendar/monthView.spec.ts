import { afterEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { nextTick } from "vue"
import { CalendarStateMonthlyLayout } from "#components"
import { calendar, character, claims, GM_ID } from "../../fixtures"
import { setWindowWidth } from "../../helpers"

const { user } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return { user: ref<Record<string, unknown> | null>(null) }
})
mockNuxtImport("useSupabaseUser", () => () => user)

/**
 * The views mounted by the test. Unmounted before the page is emptied: a view left mounted
 * re-renders with the next test's calendar, and its tooltips' portals would no longer find their
 * anchors in the page.
 */
const mounted: { unmount: () => void }[] = []

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.innerHTML = ""
  user.value = null
  setWindowWidth(1024)
})

const weeks = { weekdays: ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dimanche"], weekStart: 3 }

async function mount(data = calendar(weeks)) {
  const store = useCalendar()
  store.setActiveCalendar(data)
  // The app's store outlives each test: view the calendar's today again
  store.setViewType("month")
  store.jumpToDefaultDate()
  const wrapper = await mountSuspended(CalendarStateMonthlyLayout)
  mounted.push(wrapper)
  return { store, root: wrapper.element as HTMLElement }
}

/** Each row of the day grid, as day numbers with "_" for blank cells */
const gridRows = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('[data-testid="month-row"]')].map((row) =>
    [...row.children].map((cell) =>
      cell.classList.contains("blank-tile") ? "_" : cell.querySelector("span")!.textContent!.trim()
    )
  )

/** Placement of an event's bars: `grid-column` of their wrappers */
const placements = (root: HTMLElement, title: string) =>
  [...root.querySelectorAll<HTMLElement>("button.event-button")]
    .filter((button) => button.textContent!.includes(title))
    .map((button) => button.parentElement!.style.gridColumn.replace(/\s+/g, " "))

describe("month view with weeks", () => {
  // Year 0 started on Jeu (3), and 1 Secundo 5 is day 475 since then:
  // 1 Secundo 5 is (3 + 475) % 7 = 2: Mer, after 2 blank cells
  it("has one column per weekday and starts the month on day 1's weekday", async () => {
    const { root } = await mount()

    const rows = gridRows(root)
    expect(rows[0]).toEqual(["_", "_", "1", "2", "3", "4", "5"])
    expect(rows[1]).toEqual(["6", "7", "8", "9", "10", "11", "12"])
    expect(rows.at(-1)).toEqual(["27", "28"])
    expect(rows.every((row) => row.length <= 7)).toBe(true)
    expect(
      root.querySelector<HTMLElement>('[data-testid="month-row"]')!.style.gridTemplateColumns
    ).toBe("repeat(7, minmax(0, 1fr))")
  })

  it("names the weekdays above their columns, full and shortened", async () => {
    const { root } = await mount()

    const header = root.querySelector('[data-testid="weekday-header"]')!
    const names = [...header.querySelectorAll("abbr")]
    expect(names.map((abbr) => abbr.title)).toEqual(weeks.weekdays)
    expect(names.at(-1)!.textContent).toContain("Dim")
    expect(names.at(-1)!.textContent).toContain("Dimanche")
  })

  it("places events in their weekday's column", async () => {
    const { root } = await mount()

    // Long war, 20 Primo → 5 Secundo: days 1-5 of Secundo, columns 3-7
    expect(placements(root, "Long war")).toEqual(["3 / span 5"])
    // Harvest, 10 Secundo: 2nd row, Ven
    expect(placements(root, "Harvest")).toEqual(["5 / span 1"])
  })

  it("moves day 1 to its weekday in other months", async () => {
    const { store, root } = await mount()

    // 1 Primo 6: day 534, (3 + 534) % 7 = 5
    store.jumpToDate({ day: 1, month: 0, year: 6 })
    await nextTick()

    expect(gridRows(root)[0]).toEqual(["_", "_", "_", "_", "_", "1", "2"])
  })

  it("keeps a month starting on the first weekday free of blank cells", async () => {
    // 1 Secundo 5 falls on (1 + 475) % 7 = 0
    const { root } = await mount(calendar({ ...weeks, weekStart: 1 }))

    expect(gridRows(root)[0]).toEqual(["1", "2", "3", "4", "5", "6", "7"])
  })
})

describe("month view without weeks", () => {
  it("has no weekday names nor blank cells", async () => {
    const { root } = await mount(calendar())

    expect(root.querySelector('[data-testid="weekday-header"]')).toBeNull()
    expect(root.querySelector(".blank-tile")).toBeNull()
    expect(gridRows(root)[0]![0]).toBe("1")
  })
})

describe("month view, for screen readers", () => {
  /** Each day button's spoken name, and whether it is today and the selected day */
  const days = (root: HTMLElement) =>
    [...root.querySelectorAll<HTMLElement>(".tile button[aria-pressed]")].map((button) => ({
      name: [...button.querySelectorAll(".sr-only")]
        .map((span) => span.textContent!.trim())
        .join(" "),
      today: button.getAttribute("aria-current") === "date",
      selected: button.getAttribute("aria-pressed") === "true"
    }))

  it("names each day button by its full date, and marks today and the selected day", async () => {
    const { store, root } = await mount()
    // Today, 10 Secundo 5, is selected when the view opens on it
    expect(days(root)[9]).toEqual({ name: "Ven 10 Secundo 5", today: true, selected: true })
    expect(days(root)[2]).toEqual({ name: "Ven 3 Secundo 5", today: false, selected: false })

    store.selectDate({ day: 3, month: 1, year: 5 })
    await nextTick()

    expect(days(root)[9]).toMatchObject({ today: true, selected: false })
    expect(days(root)[2]).toMatchObject({ today: false, selected: true })
  })
})

// Regression: the day tiles kept the today they were mounted with. Saving the calendar edit
// dialog sets the calendar again without remounting the view.
describe("month view, after the calendar's today changed", () => {
  it("marks the new today", async () => {
    const { store, root } = await mount(calendar())
    const today = () =>
      [
        ...root.querySelectorAll<HTMLElement>(
          '.tile button[aria-current="date"] > span:first-child'
        )
      ].map((span) => span.textContent!.trim())
    store.selectDate({ day: 1, month: 1, year: 5 })
    await nextTick()
    expect(today()).toEqual(["10"])

    store.setActiveCalendar(calendar({ today: { day: 15, month: 1, year: 5 } }))
    await nextTick()

    expect(today()).toEqual(["15"])
  })
})

describe("month view with leap days and extra days", () => {
  // Primo, the Feast (a day every 4 years, outside the week), Secundo (29 days every 4 years),
  // Tertio; weeks of 7 days, year 0 starting on the first one
  const leapCalendar = calendar({
    weekdays: ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"],
    weekStart: 0,
    today: { day: 10, month: 2, year: 5 },
    months: [
      { id: 1, name: "Primo", days: 30, position: 0 },
      { id: 4, name: "Feast", days: 0, position: 1, kind: "extra", inWeek: false },
      { id: 2, name: "Secundo", days: 28, position: 2 },
      { id: 3, name: "Tertio", days: 31, position: 3 }
    ],
    leapRules: [
      { month: 1, days: 1, every: 4, offset: 0 },
      { month: 2, days: 1, every: 4, offset: 0 }
    ]
  })
  const leapDays = (root: HTMLElement) =>
    [...root.querySelectorAll<HTMLElement>(".leap-day")].map((day) => day.title)

  it("adds leap days in leap years, and marks them", async () => {
    const { store, root } = await mount(leapCalendar)

    expect(gridRows(root).flat().at(-1)).toBe("28")
    expect(leapDays(root)).toEqual([])

    store.jumpToDate({ day: 1, month: 2, year: 4 })
    await nextTick()

    expect(gridRows(root).flat().at(-1)).toBe("29")
    expect(leapDays(root)).toEqual(["Leap day, only in some years"])
  })

  it("shows days outside the week without weekdays, in a short grid", async () => {
    const { store, root } = await mount(leapCalendar)
    store.jumpToDate({ day: 1, month: 1, year: 4 })
    await nextTick()

    expect(root.querySelector('[data-testid="weekday-header"]')).toBeNull()
    expect(root.querySelector('[data-testid="outside-week-header"]')!.textContent).toContain(
      "Days outside the week"
    )
    expect(gridRows(root)).toEqual([["1"]])
    expect(root.querySelector('[data-testid="month-row"]')!.parentElement!.className).toContain(
      "shrink-0"
    )
  })

  it("carries the week on after days outside the week", async () => {
    const { store, root } = await mount(leapCalendar)
    store.jumpToDate({ day: 1, month: 2, year: 4 })
    await nextTick()

    // Primo 4 ends on the weekday before 1 Secundo 4: the Feast in between has no weekday
    const lastOfPrimo = store.getWeekday({ day: 30, month: 0, year: 4 })!
    const blanks = gridRows(root)[0]!.filter((cell) => cell === "_").length
    expect(blanks).toBe((lastOfPrimo + 1) % 7)
    expect(root.querySelector('[data-testid="weekday-header"]')).not.toBeNull()
  })
})

describe("month view with seasons", () => {
  /** Day number and title of each day marked with a season start */
  const seasonMarks = (root: HTMLElement) =>
    [...root.querySelectorAll<HTMLElement>('[data-testid="season-start"]')].map((mark) => [
      mark.closest("button")!.querySelector("span")!.textContent!.trim(),
      mark.title
    ])

  it("marks the day a season starts on with a leaf in its colour", async () => {
    // Today is 10 Secundo 5; Hiver starts on 15 Tertio
    const { store, root } = await mount(
      calendar({
        seasons: [
          { name: "Été", month: 1 },
          { name: "Hiver", month: 2, day: 15, color: "sky" }
        ]
      })
    )
    expect(seasonMarks(root)).toEqual([["1", "Été starts"]])
    expect(root.querySelector('[data-testid="season-start"] svg')!.classList).toContain(
      "opacity-60"
    )

    store.incrementViewMonth()
    await nextTick()
    expect(seasonMarks(root)).toEqual([["15", "Hiver starts"]])
    const leaf = root.querySelector('[data-testid="season-start"] svg')!
    expect([...leaf.classList]).toEqual(
      expect.arrayContaining(["element-sky", "text-(--fg-color)"])
    )

    // Winter carries on: nothing starts in Primo
    store.incrementViewMonth()
    await nextTick()
    expect(seasonMarks(root)).toEqual([])
  })

  it("marks nothing without seasons, or with a single one", async () => {
    const { root } = await mount(calendar())
    expect(seasonMarks(root)).toEqual([])

    const { root: lone } = await mount(calendar({ seasons: [{ name: "Saison", month: 1 }] }))
    expect(seasonMarks(lone)).toEqual([])
  })
})

describe("month view with eras", () => {
  // Today is 10 Secundo 5. The Moons end on 12 Secundo 5, and the year with them; the New Age
  // starts on 1 Primo 6
  const moons = {
    name: "Âge des Lunes",
    acronym: "AL",
    start: { day: 1, month: 0, year: 3 },
    end: { day: 12, month: 1, year: 5 },
    resetYears: true,
    endsYear: true
  }
  const newAge = {
    name: "Nouvel Âge",
    acronym: "AN",
    start: { day: 1, month: 0, year: 6 },
    resetYears: true,
    endsYear: false
  }
  /** Day number, title and flags of each day marked with an era's start or end */
  it("ends the month with the era, and marks its last day", async () => {
    const { store, root } = await mount(calendar({ eras: [moons, newAge] }))

    expect(gridRows(root).flat()).toEqual(Array.from({ length: 12 }, (_, i) => `${i + 1}`))
    // Tertio 5 never happens: straight to Primo 6, where the New Age starts
    store.incrementViewMonth()
    await nextTick()
    expect(store.currentRPGDate).toMatchObject({ month: 0, year: 6 })
  })

  it("marks an era's end and the next one's start, on their days", async () => {
    const { root } = await mount(
      calendar({
        eras: [
          { ...moons, endsYear: false },
          { ...newAge, start: { day: 13, month: 1, year: 5 } }
        ]
      })
    )

    expect(gridRows(root).flat()).toHaveLength(28)
  })
})

describe("month view with moons", () => {
  // Day 1 of Secundo 5 is day 475 since 1 Primo 0: Semetos (10 days) is 5 days in, Nox (8 days,
  // hidden) 3 days
  const semetos = {
    id: 1,
    name: "Semetos",
    cycle: 10,
    shift: 0,
    rounding: "floor" as const,
    color: "#fefce8",
    shadowColor: "#5b5e3c",
    hidden: false
  }
  const nox = { ...semetos, id: 2, name: "Nox", cycle: 8, rounding: "round" as const, hidden: true }
  /** Day number, then each moon's tooltip and phase, for each day */
  const moonDays = (root: HTMLElement) =>
    [...root.querySelectorAll<HTMLElement>('[data-testid="moons"]')].map((row) => [
      row.closest(".tile")!.querySelector("button span")!.textContent!.trim(),
      ...[...row.querySelectorAll<HTMLElement>('[data-testid="moon-phase"]')].map(
        (moon) =>
          `${moon.dataset.label} (${moon.querySelector('[data-testid="moon"]')!.getAttribute("data-phase")})`
      )
    ])
  const eventLayer = (root: HTMLElement) =>
    root.querySelector('[data-testid="month-row"]')!.nextElementSibling as HTMLElement

  it("draws every moon in its phase on every day, private ones dashed", async () => {
    const { root } = await mount(calendar({ moons: [semetos, nox] }))

    const days = moonDays(root)
    expect(days).toHaveLength(28)
    expect(days[0]).toEqual(["1", "Semetos: full moon (4)", "Nox (private): waxing gibbous (3)"])
    expect(days[5]).toEqual(["6", "Semetos: new moon (0)", "Nox (private): new moon (0)"])
    // Once per day for screen readers, not once per moon
    const firstDay = root.querySelector('[data-testid="moons"]')!
    expect([...firstDay.querySelectorAll(".sr-only")].map((label) => label.textContent)).toEqual([
      "Semetos: full moon, Nox (private): waxing gibbous"
    ])

    const [shown, hidden] = root.querySelectorAll<SVGElement>('[data-testid="moon"]')
    expect(shown!.querySelector("circle[stroke-dasharray]")).toBeNull()
    expect(hidden!.querySelector("circle[stroke-dasharray]")).not.toBeNull()
    expect(shown!.querySelector("circle")!.getAttribute("fill")).toBe("#5b5e3c")
    expect(shown!.querySelector('[data-testid="moon-lit"]')!.getAttribute("fill")).toBe("#fefce8")
  })

  it("says a moon's phase in one tooltip, moved to the moon under the mouse", async () => {
    const { store, root } = await mount(calendar({ moons: [semetos, nox] }))
    const tooltips = () =>
      [...document.querySelectorAll('[data-testid="moon-tooltip"]')].map((p) => p.textContent)
    const hover = async (target: Element, pointerType = "mouse") => {
      target.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType }))
      await nextTick()
    }
    const moons = root.querySelectorAll('[data-testid="moon-phase"]')
    expect(tooltips()).toEqual([])

    await hover(moons[0]!.querySelector("circle")!, "touch")
    expect(tooltips()).toEqual([])

    await hover(moons[0]!.querySelector("circle")!)
    await vi.waitFor(() => expect(new Set(tooltips())).toEqual(new Set(["Semetos: full moon"])))
    await hover(moons[1]!)
    await vi.waitFor(() =>
      expect(new Set(tooltips())).toEqual(new Set(["Nox (private): waxing gibbous"]))
    )

    await hover(root.querySelector(".tile")!)
    await vi.waitFor(() => expect(tooltips()).toEqual([]))

    await hover(moons[1]!)
    await vi.waitFor(() => expect(tooltips()).not.toEqual([]))
    store.incrementViewMonth()
    await vi.waitFor(() => expect(tooltips()).toEqual([]))
  })

  it("leaves the moons room above the events on phones, beside the day number from md", async () => {
    const { root } = await mount(calendar({ moons: [semetos] }))
    expect(eventLayer(root).classList).toContain("top-11")
    expect(eventLayer(root).classList).toContain("md:top-10")

    const { root: moonless } = await mount(calendar())
    expect(eventLayer(moonless).classList).toContain("top-8")
    expect(moonDays(moonless)).toEqual([])
  })
})

describe("month view, for its GM", () => {
  /** The day tiles, once the GM's create overlays (client-only, lazy on large screens) are in */
  async function gmTiles(width: number) {
    setWindowWidth(width)
    user.value = claims(GM_ID)
    const { root } = await mount()
    // The large-screen overlay is a lazy chunk: slow to load while the e2e build runs alongside
    await vi.waitFor(
      () => expect(root.querySelector('[data-testid="day-create-overlay"]')).not.toBeNull(),
      { timeout: 5000 }
    )
    return [...root.querySelectorAll<HTMLElement>(".tile")]
  }

  // A click on a day's empty space creates an event there: a shortcut for the mouse. The
  // keyboard and screen readers get the menu's "New event" button instead of a second, unnamed
  // stop per day
  it.each([1440, 375])(
    "keeps the create overlays out of the keyboard's way and of screen readers, at %ipx",
    async (width) => {
      const tiles = await gmTiles(width)

      expect(tiles).toHaveLength(28)
      for (const tile of tiles) {
        const overlay = tile.querySelector('[data-testid="day-create-overlay"]')!
        expect(overlay.getAttribute("tabindex")).toBe("-1")
        expect(overlay.getAttribute("aria-hidden")).toBe("true")
        // One stop per day: its number
        expect(tile.querySelectorAll('button:not([tabindex="-1"])')).toHaveLength(1)
      }
    }
  )
})

describe("month view, with the wheel", () => {
  const wheel = (root: HTMLElement, { ctrlKey, metaKey, ...init }: WheelEventInit) => {
    const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, ...init })
    Object.defineProperties(event, { ctrlKey: { value: ctrlKey }, metaKey: { value: metaKey } })
    root.querySelector(".tile")!.dispatchEvent(event)
    return event.defaultPrevented
  }

  it("moves a month down or up", async () => {
    const { store, root } = await mount()
    expect(wheel(root, { deltaY: 100 })).toBe(true)
    expect(store.currentDate.currentMonth).toBe(2)
    expect(wheel(root, { deltaY: -100 })).toBe(true)
    expect(store.currentDate.currentMonth).toBe(1)
  })

  it.each([
    ["a sideways swipe", { deltaX: 100, deltaY: 0 }],
    ["a mostly sideways swipe", { deltaX: 100, deltaY: 20 }],
    ["zooming with Ctrl", { deltaY: 100, ctrlKey: true }],
    ["zooming with Cmd", { deltaY: 100, metaKey: true }]
  ])("leaves %s to the browser", async (_, init) => {
    const { store, root } = await mount()
    expect(wheel(root, init)).toBe(false)
    expect(store.currentDate.currentMonth).toBe(1)
  })
})

describe("month view with characters", () => {
  const birthday = (name: string, id: number, extra = {}) =>
    character(id, name, { birth: { day: 10, month: 1, year: 1 }, ...extra })
  const tiles = (parent: ParentNode) =>
    [...parent.querySelectorAll<HTMLElement>("button.event-button .truncate")].map((tile) =>
      tile.textContent!.trim()
    )

  it("puts them in their day's column, after its events", async () => {
    const { store, root } = await mount(
      calendar({
        ...weeks,
        characters: [
          birthday("Ilse", 1),
          character(2, "Hask", { death: { day: 3, month: 1, year: 5 } })
        ]
      })
    )
    expect(placements(root, "Ilse, 4")).toEqual(["5 / span 1"])
    expect(placements(root, "Hask, death")).toEqual(["5 / span 1"])
    expect(tiles(root).slice(-2)).toEqual(["Harvest", "Ilse, 4"])

    store.incrementViewYear()
    await nextTick()
    expect(tiles(root)).toEqual(["Ilse, 5"])
  })
})
