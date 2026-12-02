import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarInputSeasons } from "#components"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import {
  areValidFormSeasons,
  followRemovedMonths,
  nextSeasonColor,
  SEASON_COLORS,
  toFormSeasons,
  toSeasons,
  type FormSeason
} from "~/utils/seasonForm"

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

  it("get the next unused colour", () => {
    expect(nextSeasonColor([])).toBe("emerald")
    expect(nextSeasonColor([{ color: "emerald" }, {}, { color: "orange" }])).toBe("amber")
    expect(nextSeasonColor(SEASON_COLORS.map((color) => ({ color })))).toBe("emerald")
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
  async function mountSeasons(seasons: (list: CalendarMonth[]) => FormSeason[] = () => []) {
    const list = months()
    const state = reactive({ months: list, seasons: seasons(list) })
    const wrapper = await mountSuspended(CalendarInputSeasons, {
      props: {
        modelValue: state.seasons,
        months: state.months,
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
    expect(wrapper.find('[data-testid="season-month"]').exists()).toBe(true)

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
    expect(wrapper.find('[data-testid="season-month"]').exists()).toBe(false)

    await toggle.trigger("click")
    await flushPromises()
    expect(toggle.attributes("aria-expanded")).toBe("true")
    expect(wrapper.find('[data-testid="season-month"]').text()).toContain("Feast")
    // No colour yet (older seasons): the picker says so
    expect(wrapper.find('button[id$="-color"]').text()).toBe("No color")

    await toggle.trigger("click")
    await flushPromises()
    expect(toggle.attributes("aria-expanded")).toBe("false")
  })

  it("previews each season's months, in the order they start", async () => {
    const { wrapper } = await mountSeasons((list) => [
      { name: "Hiver", month: list[3]! },
      { name: "Été", month: list[1]!, color: "amber" }
    ])

    const items = wrapper.findAll('[data-testid="seasons-preview"] li')
    expect(items.map((li) => li.text())).toEqual(["Été: Feast, Secundo", "Hiver: Tertio, Primo"])
    // With a colour square when the season has a colour
    expect(items.map((li) => li.classes())).toEqual([
      expect.arrayContaining(["bgc", "element-amber"]),
      []
    ])
  })

  it("flags blank names and seasons starting with the same month", async () => {
    const { wrapper, state } = await mountSeasons((list) => [
      { name: "Hiver", month: list[0]! },
      { name: "Été", month: list[0]! }
    ])

    expect(wrapper.find('[data-testid="seasons-same-month"]').text()).toContain("Primo")
    expect(wrapper.find('[data-testid="seasons-preview"]').exists()).toBe(false)

    await wrapper.findAll('[data-testid="season-name"]')[1]!.setValue(" ")
    expect(wrapper.find('[data-testid="seasons-invalid-name"]').exists()).toBe(true)
    expect(state.seasons[1]!.name).toBe(" ")
  })

  it("removes a season", async () => {
    const { wrapper, state } = await mountSeasons((list) => [{ name: "Été", month: list[1]! }])

    await wrapper.find('button[aria-label="Remove this season"]').trigger("click")

    expect(state.seasons).toEqual([])
  })
})
