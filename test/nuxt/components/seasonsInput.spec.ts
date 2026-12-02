import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarInputSeasons } from "#components"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import {
  areValidFormSeasons,
  followRemovedMonths,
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

  it("adds seasons on the first months without one, focusing their name", async () => {
    const { wrapper, state } = await mountSeasons()
    expect(wrapper.text()).toContain("No seasons.")

    await wrapper.find('[data-testid="add-season"]').trigger("click")
    await flushPromises()
    expect(state.seasons).toEqual([{ name: "", month: state.months[0] }])
    expect(document.activeElement).toBe(wrapper.find('[data-testid="season-name"]').element)
    expect(wrapper.find('[data-testid="seasons-invalid-name"]').exists()).toBe(true)

    await wrapper.find('[data-testid="add-season"]').trigger("click")
    await flushPromises()
    expect(state.seasons[1]!.month).toStrictEqual(state.months[1])
  })

  it("previews each season's months, in the order they start", async () => {
    const { wrapper } = await mountSeasons((list) => [
      { name: "Hiver", month: list[3]! },
      { name: "Été", month: list[1]! }
    ])

    const items = wrapper.findAll('[data-testid="seasons-preview"] li').map((li) => li.text())
    expect(items).toEqual(["Été: Feast, Secundo", "Hiver: Tertio, Primo"])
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

  it("moves a season to its next month when its own is removed", async () => {
    const { wrapper, state } = await mountSeasons((list) => [{ name: "Été", month: list[1]! }])

    state.months.splice(1, 1)
    await flushPromises()

    expect(state.seasons).toEqual([{ name: "Été", month: state.months[1] }])
    expect(wrapper.find('[data-testid="seasons-preview"]').text()).toContain(
      "Été: Secundo, Tertio, Primo"
    )
  })

  it("removes a season", async () => {
    const { wrapper, state } = await mountSeasons((list) => [{ name: "Été", month: list[1]! }])

    await wrapper.find('button[aria-label="Remove this season"]').trigger("click")

    expect(state.seasons).toEqual([])
  })
})
