import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarInputSeasons } from "#components"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { LeapRule } from "@@/models/LeapRule"
import {
  areValidFormSeasons,
  firstFreeStart,
  followRemovedMonths,
  nextSeasonColor,
  SEASON_COLORS,
  toFormSeasons,
  toSeasons,
  type FormSeason
} from "~/utils/calendar/seasonForm"

afterEach(() => {
  document.body.innerHTML = ""
})

const months = (): CalendarMonth[] => [
  { name: "Primo", days: 30, position: 0, kind: "month", inWeek: true },
  { name: "Feast", days: 2, position: 1, kind: "extra", inWeek: true },
  { name: "Secundo", days: 28, position: 2, kind: "month", inWeek: true },
  { name: "Tertio", days: 31, position: 3, kind: "month", inWeek: true }
]

describe("seasons in the forms", () => {
  it("point to month objects while edited, and to indexes once stored", () => {
    const list = months()
    const seasons = toFormSeasons(
      [
        { name: "Hiver", month: 3 },
        { name: "Été", month: 1 }
      ],
      list
    )

    // In the order they start
    expect(seasons.map((season) => season.month)).toEqual([list[1], list[3]])
    // Tertio moved first: its season follows it, and comes first
    expect(toSeasons(seasons, [list[3]!, list[0]!, list[1]!, list[2]!])).toEqual([
      { name: "Hiver", month: 0 },
      { name: "Été", month: 2 }
    ])
    // Names are trimmed
    expect(toSeasons([{ name: " Été ", month: list[0]! }], list)).toEqual([
      { name: "Été", month: 0 }
    ])
  })

  it("keep their colour, and leave it out when they have none", () => {
    const list = months()
    const seasons = toFormSeasons(
      [
        { name: "Hiver", month: 3, color: "sky" },
        { name: "Été", month: 1 }
      ],
      list
    )

    expect(seasons).toEqual([
      { name: "Été", month: list[1] },
      { name: "Hiver", month: list[3], color: "sky" }
    ])
    expect(toSeasons(seasons, list)).toEqual([
      { name: "Été", month: 1 },
      { name: "Hiver", month: 3, color: "sky" }
    ])
  })

  it("start with their next month left when theirs is removed, and go with all their months", () => {
    const list = months()
    const seasons: FormSeason[] = [
      { name: "Hiver", month: list[3]! },
      { name: "Été", month: list[1]! }
    ]

    // The Feast removed: Été starts with Secundo
    expect(followRemovedMonths(seasons, list, [list[0]!, list[2]!, list[3]!])).toEqual([
      { name: "Hiver", month: list[3] },
      { name: "Été", month: list[2] }
    ])
    // Tertio removed: Hiver starts with Primo, past the end of the year
    expect(followRemovedMonths(seasons, list, [list[0]!, list[1]!, list[2]!])).toEqual([
      { name: "Hiver", month: list[0] },
      { name: "Été", month: list[1] }
    ])
    // The Feast and Secundo removed: Été has no month left
    expect(followRemovedMonths(seasons, list, [list[0]!, list[3]!])).toEqual([
      { name: "Hiver", month: list[3] }
    ])
  })

  it("keep their start day, and leave it out on day 1", () => {
    const list = months()
    const seasons = toFormSeasons(
      [
        { name: "Hiver", month: 3, day: 21 },
        { name: "Été", month: 0, day: 1 }
      ],
      list
    )

    expect(seasons).toEqual([
      { name: "Été", month: list[0] },
      { name: "Hiver", month: list[3], day: 21 }
    ])
    expect(toSeasons([...seasons, { name: "Automne", month: list[3]!, day: 2 }], list)).toEqual([
      { name: "Été", month: 0 },
      { name: "Automne", month: 3, day: 2 },
      { name: "Hiver", month: 3, day: 21 }
    ])
  })

  it("keep their day when their month stays, and start on day 1 of the next one otherwise", () => {
    const list = months()
    const seasons: FormSeason[] = [
      { name: "Hiver", month: list[3]!, day: 21 },
      { name: "Été", month: list[1]!, day: 2 }
    ]

    // The Feast removed: Été starts on 1 Secundo, Hiver keeps its day
    const moved = followRemovedMonths(seasons, list, [list[0]!, list[2]!, list[3]!])
    expect(moved).toEqual([
      { name: "Hiver", month: list[3], day: 21 },
      { name: "Été", month: list[2] }
    ])
    expect(moved[1]).not.toHaveProperty("day")
  })

  it("drop a season whose days were all in a removed month", () => {
    const list = months()
    const seasons: FormSeason[] = [
      { name: "Hiver", month: list[0]! },
      { name: "Été", month: list[0]!, day: 15 }
    ]

    // Primo removed: Hiver only had its days 1 to 14, Été goes on into the Feast
    expect(followRemovedMonths(seasons, list, list.slice(1))).toEqual([
      { name: "Été", month: list[1] }
    ])
  })

  it("start new seasons on the first free day 1, then on a free day", () => {
    const list = months()

    expect(firstFreeStart([], list)).toEqual({ month: list[0] })
    expect(firstFreeStart([{ name: "A", month: list[0]! }], list)).toEqual({ month: list[1] })
    const allFirstDays = list.map((month) => ({ name: month.name, month }))
    expect(firstFreeStart(allFirstDays, list)).toEqual({ month: list[0], day: 2 })
  })

  it("get the next unused colour", () => {
    expect(nextSeasonColor([])).toBe("emerald")
    expect(nextSeasonColor([{ color: "emerald" }, {}, { color: "orange" }])).toBe("amber")
    expect(nextSeasonColor(SEASON_COLORS.map((color) => ({ color })))).toBe("emerald")
  })

  it("start on different days, which their month has", () => {
    const list = months()
    const leapSecundo = [{ month: 2, days: 1, every: 4, offset: 0 }]

    // Several in a month
    expect(
      areValidFormSeasons(
        [
          { name: "Hiver", month: list[0]! },
          { name: "Été", month: list[0]!, day: 15 }
        ],
        list
      )
    ).toBe(true)
    expect(
      areValidFormSeasons(
        [
          { name: "Hiver", month: list[0]!, day: 15 },
          { name: "Été", month: list[0]!, day: 15 }
        ],
        list
      )
    ).toBe(false)
    // 29 Secundo only with a leap rule
    expect(areValidFormSeasons([{ name: "Été", month: list[2]!, day: 29 }], list)).toBe(false)
    expect(
      areValidFormSeasons([{ name: "Été", month: list[2]!, day: 29 }], list, leapSecundo)
    ).toBe(true)
  })

  it("need names and different first months", () => {
    const list = months()

    expect(areValidFormSeasons([], list)).toBe(true)
    expect(
      areValidFormSeasons(
        [
          { name: "Hiver", month: list[3]! },
          { name: "Été", month: list[1]! }
        ],
        list
      )
    ).toBe(true)
    expect(areValidFormSeasons([{ name: " ", month: list[0]! }], list)).toBe(false)
    expect(areValidFormSeasons([{ name: "x".repeat(65), month: list[0]! }], list)).toBe(false)
    expect(
      areValidFormSeasons(
        [
          { name: "Hiver", month: list[0]! },
          { name: "Été", month: list[0]! }
        ],
        list
      )
    ).toBe(false)
    expect(
      areValidFormSeasons([{ name: "Hiver", month: { name: "Gone", days: 30, position: 9 } }], list)
    ).toBe(false)
  })
})

describe("seasons input", () => {
  async function mountSeasons(
    seasons: (list: CalendarMonth[]) => FormSeason[] = () => [],
    leapRules: LeapRule[] = []
  ) {
    const list = months()
    const state = reactive({ months: list, seasons: seasons(list) })
    const wrapper = await mountSuspended(CalendarInputSeasons, {
      props: {
        modelValue: state.seasons,
        months: state.months,
        leapRules,
        "onUpdate:modelValue": (value: FormSeason[]) => {
          state.seasons = value
          wrapper.setProps({ modelValue: value })
        }
      },
      attachTo: document.body
    })
    return { wrapper, state }
  }

  it("adds a named season on the first month without one, opened, and clears the name", async () => {
    const { wrapper, state } = await mountSeasons()
    const addButton = () => wrapper.find<HTMLButtonElement>('[data-testid="add-season"]')
    const newName = () => wrapper.find<HTMLInputElement>('[data-testid="new-season-name"]')
    expect(wrapper.text()).toContain("No seasons.")
    // No name, no season
    expect(addButton().element.disabled).toBe(true)

    await newName().setValue(" Hiver ")
    await addButton().trigger("click")
    await flushPromises()
    expect(state.seasons).toEqual([{ name: "Hiver", month: state.months[0], color: "emerald" }])
    expect(newName().element.value).toBe("")
    expect(document.activeElement).toBe(newName().element)
    // Opened on its options
    expect(wrapper.find('[data-testid="season-start-day"]').exists()).toBe(true)

    // Enter adds too, on the next month
    await newName().setValue("Été")
    await newName().trigger("keydown", { key: "Enter" })
    await flushPromises()
    expect(state.seasons[1]).toEqual({ name: "Été", month: state.months[1], color: "amber" })
  })

  it("opens and closes a season's options with the toggle on its left", async () => {
    const { wrapper } = await mountSeasons((list) => [{ name: "Été", month: list[1]! }])
    const toggle = wrapper.find('[data-testid="season-toggle"]')
    const header = toggle.element.parentElement!

    // The toggle comes first, before the name and the delete button
    expect(header.firstElementChild).toBe(toggle.element)
    expect(toggle.attributes("aria-expanded")).toBe("false")
    expect(toggle.text()).toBe("Show or hide the options of Été")
    expect(wrapper.find('[data-testid="season-start-day"]').exists()).toBe(false)

    await toggle.trigger("click")
    await flushPromises()
    expect(toggle.attributes("aria-expanded")).toBe("true")
    expect(wrapper.find('[data-testid="season-start-day"]').text()).toBe("1 Feast")
    // No colour yet (older seasons): the picker says so
    expect(wrapper.find('button[id$="-color"]').text()).toBe("No colour")

    await toggle.trigger("click")
    await flushPromises()
    expect(toggle.attributes("aria-expanded")).toBe("false")
  })

  it("marks each season with its colour, or a grey one", async () => {
    const { wrapper, state } = await mountSeasons((list) => [
      { name: "Hiver", month: list[3]! },
      { name: "Été", month: list[1]!, color: "amber" }
    ])
    const marks = () => wrapper.findAll('[data-testid="season-mark"]').map((mark) => mark.classes())
    expect(marks()[0]).toContain("element-none")
    expect(marks()[1]).toContain("element-amber")

    state.seasons[0]!.color = "sky"
    await flushPromises()
    expect(marks()[0]).toContain("element-sky")
  })

  it("previews each season's dates, in the order they start", async () => {
    const { wrapper } = await mountSeasons((list) => [
      { name: "Hiver", month: list[3]!, day: 21 },
      { name: "Été", month: list[1]!, color: "amber" }
    ])

    const items = wrapper.findAll('[data-testid="seasons-preview"] li')
    expect(items.map((li) => li.text())).toEqual([
      "Été: 1 Feast to 20 Tertio",
      "Hiver: 21 Tertio to 30 Primo"
    ])
    // With a colour square when the season has a colour
    expect(items.map((li) => li.classes())).toEqual([
      expect.arrayContaining(["bgc", "element-amber"]),
      []
    ])
  })

  it("flags blank names and seasons starting on the same day", async () => {
    const { wrapper, state } = await mountSeasons((list) => [
      { name: "Hiver", month: list[0]! },
      { name: "Été", month: list[0]!, day: 1 }
    ])

    expect(wrapper.find('[data-testid="seasons-same-day"]').text()).toBe(
      "Error: Two seasons start on 1 Primo. Only one can start on a given day."
    )
    expect(wrapper.find('[data-testid="seasons-preview"]').exists()).toBe(false)

    await wrapper.findAll('[data-testid="season-name"]')[1]!.setValue(" ")
    expect(wrapper.find('[data-testid="seasons-invalid-name"]').exists()).toBe(true)
    expect(state.seasons[1]!.name).toBe(" ")
  })

  it("flags a start day its month never has, leap days aside", async () => {
    const season = (list: CalendarMonth[]) => [{ name: "Été", month: list[2]!, day: 29 }]

    const { wrapper } = await mountSeasons(season)
    expect(wrapper.find('[data-testid="seasons-day-out-of-month"]').text()).toBe(
      "Error: Été starts on day 29, but Secundo has 28 days at most."
    )

    const { wrapper: leap } = await mountSeasons(season, [
      { month: 2, days: 1, every: 4, offset: 0 }
    ])
    expect(leap.find('[data-testid="seasons-day-out-of-month"]').exists()).toBe(false)
  })

  describe("start day picker", () => {
    async function openPicker(...[seasons, leapRules]: Parameters<typeof mountSeasons>) {
      const mounted = await mountSeasons(seasons, leapRules)
      await mounted.wrapper.findAll('[data-testid="season-toggle"]').at(-1)!.trigger("click")
      await flushPromises()
      const trigger = mounted.wrapper.findAll('[data-testid="season-start-day"]').at(-1)!
      await trigger.trigger("click")
      await flushPromises()
      const panel = () => document.querySelector('[data-testid="season-start-panel"]')
      const monthButtons = () => [
        ...document.querySelectorAll<HTMLButtonElement>('[data-testid="season-start-month"]')
      ]
      const days = () => [
        ...document.querySelectorAll<HTMLButtonElement>('[data-testid="season-start-day-option"]')
      ]
      return { ...mounted, trigger, panel, monthButtons, days }
    }

    it("shows the season's month and days, and sets both on a click", async () => {
      const { state, trigger, panel, monthButtons, days } = await openPicker((list) => [
        { name: "Été", month: list[0]!, day: 3 }
      ])

      expect(monthButtons().map((button) => button.textContent!.trim())).toEqual([
        "Primo",
        expect.stringContaining("Feast"),
        "Secundo",
        "Tertio"
      ])
      expect(monthButtons()[0]!.getAttribute("aria-pressed")).toBe("true")
      expect(days()).toHaveLength(30)
      expect(days()[2]!.getAttribute("aria-pressed")).toBe("true")

      monthButtons()[2]!.click()
      await flushPromises()
      expect(days()).toHaveLength(28)
      // Not picked until a day is
      expect(state.seasons[0]!.month).toBe(state.months[0])

      days()[20]!.click()
      await flushPromises()
      expect(state.seasons[0]).toMatchObject({ month: state.months[2], day: 21 })
      expect(trigger.text()).toBe("21 Secundo")
      expect(panel()).toBeNull()
    })

    it("leaves the day out for day 1", async () => {
      const { state, days } = await openPicker((list) => [{ name: "Été", month: list[0]!, day: 3 }])

      days()[0]!.click()
      await flushPromises()
      expect(state.seasons[0]!.day).toBeUndefined()
    })

    it("offers leap days, marked, and not the days other seasons start on", async () => {
      const { monthButtons, days } = await openPicker(
        (list) => [
          { name: "Hiver", month: list[2]!, day: 10 },
          { name: "Été", month: list[0]! }
        ],
        [{ month: 2, days: 1, every: 4, offset: 0 }]
      )

      monthButtons()[2]!.click()
      await flushPromises()
      expect(days()).toHaveLength(29)
      expect(days()[28]!.classList).toContain("leap-day")
      expect(days()[28]!.title).toBe("Leap day, only in some years")
      expect(days()[9]!.disabled).toBe(true)
      expect(days()[9]!.title).toBe("Hiver starts on this day")
    })
  })

  it("removes a season", async () => {
    const { wrapper, state } = await mountSeasons((list) => [{ name: "Été", month: list[1]! }])

    await wrapper.find('button[aria-label="Remove Été"]').trigger("click")

    expect(state.seasons).toEqual([])
  })
})
