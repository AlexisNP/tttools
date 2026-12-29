import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarInputEras } from "#components"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import { YEAR_MAX } from "@@/models/Date"
import type { Era } from "@@/models/Era"
import type { LeapRule } from "@@/models/LeapRule"
import {
  areValidFormEras,
  eraAcronym,
  formEraIssues,
  newEraStart,
  removedEraMonths,
  toEras,
  toFormEras,
  type FormEra
} from "~/utils/calendar/eraForm"

const mounted: { unmount(): void }[] = []

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.innerHTML = ""
})

// Secundo has 29 days every 4 years, from year 0
const months = (): CalendarMonth[] => [
  { name: "Primo", days: 30, position: 0, kind: "month", inWeek: true },
  { name: "Secundo", days: 28, position: 1, kind: "month", inWeek: true },
  { name: "Tertio", days: 31, position: 2, kind: "month", inWeek: true }
]
const leapRules: LeapRule[] = [{ month: 1, days: 1, every: 4, offset: 0 }]

/** The Moons, from 1 Primo 3 to 12 Secundo 5, ending their year; the New Age from 1 Primo 6 */
const formEras = (list: CalendarMonth[]): FormEra[] => [
  {
    name: "Âge des Lunes",
    acronym: "AL",
    start: { day: 1, month: list[0]!, year: 3 },
    end: { day: 12, month: list[1]!, year: 5 },
    resetYears: true,
    endsYear: true
  },
  {
    name: "Nouvel Âge",
    acronym: "AN",
    start: { day: 1, month: list[0]!, year: 6 },
    resetYears: true,
    endsYear: false
  }
]

describe("eras in the forms", () => {
  it("point to month objects while edited, and to indexes once stored", () => {
    const list = months()
    const stored: Era[] = [
      {
        name: "B",
        acronym: "B",
        start: { day: 1, month: 0, year: 9 },
        resetYears: false,
        endsYear: false
      },
      {
        name: "A",
        acronym: "A",
        start: { day: 3, month: 2, year: 1 },
        end: { day: 2, month: 1, year: 8 },
        resetYears: true,
        endsYear: false
      }
    ]
    const eras = toFormEras(stored, list)

    // In the order they start
    expect(eras.map((era) => era.name)).toEqual(["A", "B"])
    expect(eras[0]!.start.month).toBe(list[2])
    expect(eras[1]).not.toHaveProperty("end")

    // Tertio moved first: dates follow their months
    expect(toEras(eras, [list[2]!, list[0]!, list[1]!])).toEqual([
      { ...stored[1], start: { day: 3, month: 0, year: 1 }, end: { day: 2, month: 2, year: 8 } },
      { ...stored[0], start: { day: 1, month: 1, year: 9 } }
    ])
  })

  it("trim names and acronyms, read typed numbers, and end a year only with an end", () => {
    const list = months()
    const typed = {
      name: " Âge ",
      acronym: " AG ",
      start: { day: "4", month: list[0]!, year: "-2" },
      resetYears: false,
      endsYear: true
    } as unknown as FormEra

    expect(toEras([typed], list)).toEqual([
      {
        name: "Âge",
        acronym: "AG",
        start: { day: 4, month: 0, year: -2 },
        resetYears: false,
        endsYear: false
      }
    ])
  })

  it("are checked against the months and the leap rules", () => {
    const list = months()
    expect(areValidFormEras(formEras(list), list, leapRules)).toBe(true)

    // 29 Secundo exists in year 4 only
    const leapEnd = formEras(list)
    leapEnd[0]!.end = { day: 29, month: list[1]!, year: 4 }
    expect(areValidFormEras(leapEnd, list, leapRules)).toBe(true)
    leapEnd[0]!.end.year = 5
    expect(formEraIssues(leapEnd, list, leapRules)).toEqual([
      { code: "day_out_of_month", era: 0, field: "end" }
    ])

    const overlapping = formEras(list)
    overlapping[1]!.start.year = 4
    expect(formEraIssues(overlapping, list, leapRules).map((issue) => issue.code)).toEqual([
      "overlap"
    ])

    const blank = formEras(list)
    blank[1]!.acronym = " "
    expect(areValidFormEras(blank, list, leapRules)).toBe(false)

    const halfYear = formEras(list)
    halfYear[1]!.start.year = "" as unknown as number
    expect(areValidFormEras(halfYear, list, leapRules)).toBe(false)

    const farOff = formEras(list)
    farOff[1]!.start.year = YEAR_MAX
    expect(areValidFormEras(farOff, list, leapRules)).toBe(true)
    farOff[1]!.start.year = YEAR_MAX + 1
    expect(areValidFormEras(farOff, list, leapRules)).toBe(false)
  })

  it("name the removed months their dates are in", () => {
    const list = months()
    const eras = formEras(list)

    expect(removedEraMonths(eras, list)).toEqual([])
    expect(removedEraMonths(eras, [list[1]!, list[2]!])).toEqual(["Primo"])
    expect(formEraIssues(eras, [list[1]!, list[2]!]).map((issue) => issue.code)).toContain(
      "unknown_month"
    )
  })

  it("start a new era after the last one, else on today's year", () => {
    const list = months()

    expect(newEraStart([], list, leapRules, 7)).toEqual({ day: 1, month: list[0], year: 7 })
    // The last era goes on: the next year after its start
    expect(newEraStart(formEras(list), list, leapRules, 7)).toEqual({
      day: 1,
      month: list[0],
      year: 7
    })
    // The day after the end, or the next year when the era ends its year
    const [moons] = formEras(list)
    expect(newEraStart([{ ...moons!, endsYear: false }], list, leapRules, 0)).toEqual({
      day: 13,
      month: list[1],
      year: 5
    })
    expect(newEraStart([moons!], list, leapRules, 0)).toEqual({ day: 1, month: list[0], year: 6 })
  })

  it("get an acronym from the initials of their name", () => {
    expect(eraAcronym("Âge des Lunes")).toBe("AL")
    expect(eraAcronym("  the long night ")).toBe("TLN")
    expect(eraAcronym("A B C D E F G H I J")).toBe("ABCDEFGH")
  })
})

describe("eras input", () => {
  async function mountEras(
    eras: (list: CalendarMonth[]) => FormEra[] = () => [],
    list: CalendarMonth[] = months()
  ) {
    const state = reactive({ months: list, eras: eras(list) })
    const wrapper = await mountSuspended(CalendarInputEras, {
      props: {
        modelValue: state.eras,
        months: state.months,
        leapRules,
        today: { day: 10, month: 1, year: 5 },
        "onUpdate:modelValue": (value: FormEra[]) => {
          state.eras = value
          wrapper.setProps({ modelValue: value })
        }
      },
      attachTo: document.body
    })
    mounted.push(wrapper)
    const toggle = async (index = -1) => {
      await wrapper.findAll('[data-testid="era-toggle"]').at(index)!.trigger("click")
      await flushPromises()
    }
    const messages = () => wrapper.findAll('[data-testid="eras-issue"]').map((p) => p.text())
    return { wrapper, state, toggle, messages }
  }

  it("adds a named era with its initials, on today's year, opened", async () => {
    const { wrapper, state } = await mountEras()
    const addButton = () => wrapper.find<HTMLButtonElement>('[data-testid="add-era"]')
    const newName = () => wrapper.find<HTMLInputElement>('[data-testid="new-era-name"]')
    expect(wrapper.text()).toContain("No eras.")
    expect(addButton().element.disabled).toBe(true)

    await newName().setValue(" Âge des Lunes ")
    await addButton().trigger("click")
    await flushPromises()
    expect(state.eras).toEqual([
      {
        name: "Âge des Lunes",
        acronym: "AL",
        start: { day: 1, month: state.months[0], year: 5 },
        resetYears: false,
        endsYear: false
      }
    ])
    expect(newName().element.value).toBe("")
    expect(wrapper.find<HTMLInputElement>('[data-testid="era-acronym"]').element.value).toBe("AL")
    expect(wrapper.find('[data-testid="era-date-day"]').text()).toBe("1 Primo")
    expect(wrapper.find<HTMLInputElement>('[data-testid="era-date-year"]').element.value).toBe("5")

    // The first era goes on: the next one needs it to end
    await newName().setValue("Nouvel Âge")
    await newName().trigger("keydown", { key: "Enter" })
    await flushPromises()
    expect(state.eras[1]).toMatchObject({ acronym: "NA", start: { day: 1, year: 6 } })
    expect(wrapper.findAll('[data-testid="eras-issue"]').map((p) => p.text())).toEqual([
      "Error: Âge des Lunes needs an end, because another era starts after it."
    ])
  })

  it("adds no era while the calendar has no months", async () => {
    const { wrapper } = await mountEras(undefined, [])

    await wrapper.find('[data-testid="new-era-name"]').setValue("Âge des Lunes")

    expect(wrapper.find<HTMLButtonElement>('[data-testid="add-era"]').element.disabled).toBe(true)
  })

  it("previews each era's dates and years, in the order they start", async () => {
    const { wrapper } = await mountEras((list) => formEras(list).toReversed())

    expect(wrapper.findAll('[data-testid="eras-preview"] li').map((li) => li.text())).toEqual([
      "AL: 1 Primo 3 to 12 Secundo 5, years 1 to 3. The rest of year 5 never happens.",
      "AN: from 1 Primo 6, years 1 onward."
    ])
  })

  it("carries on the count of the era before, without a reset", async () => {
    const { wrapper } = await mountEras((list) => {
      const eras = formEras(list)
      eras[1]!.resetYears = false
      return eras
    })

    expect(wrapper.findAll('[data-testid="eras-preview"] li').at(-1)!.text()).toBe(
      "AN: from 1 Primo 6, years 4 onward."
    )
  })

  it("sets and removes an era's end, and only ends its year with one", async () => {
    const { wrapper, state, toggle } = await mountEras((list) => formEras(list).slice(1))
    await toggle()
    const endsYear = () => wrapper.find<HTMLButtonElement>('[data-testid="era-ends-year"]')
    expect(wrapper.find('[data-testid="era-end"]').exists()).toBe(false)
    expect(endsYear().element.disabled).toBe(true)

    await wrapper.find('[data-testid="era-add-end"]').trigger("click")
    await flushPromises()
    expect(state.eras[0]!.end).toEqual({ day: 1, month: state.months[0], year: 7 })
    expect(endsYear().element.disabled).toBe(false)

    await endsYear().trigger("click")
    await flushPromises()
    expect(state.eras[0]!.endsYear).toBe(true)

    await wrapper.find('[data-testid="era-remove-end"]').trigger("click")
    await flushPromises()
    expect(state.eras[0]).not.toHaveProperty("end")
    expect(state.eras[0]!.endsYear).toBe(false)
  })

  it("flags overlaps, ends before starts, shared acronyms and blank fields", async () => {
    const { wrapper, state, toggle, messages } = await mountEras(formEras)
    await toggle(0)

    state.eras[1]!.start.year = 5
    state.eras[1]!.acronym = "al"
    await flushPromises()
    expect(messages()).toEqual([
      "Error: Nouvel Âge has the same acronym as another era.",
      "Error: Nouvel Âge starts before the era before it ends."
    ])

    state.eras[1]!.start.year = 6
    state.eras[1]!.acronym = "AN"
    state.eras[0]!.end!.year = 2
    await flushPromises()
    expect(messages()).toEqual(["Error: Âge des Lunes ends before it starts."])
    expect(wrapper.findAll('[data-testid="era-date-day"]')[1]!.classes()).toContain(
      "inset-ring-destructive"
    )

    state.eras[0]!.end!.year = 5
    state.eras[0]!.name = " "
    await flushPromises()
    expect(wrapper.find('[data-testid="eras-invalid-fields"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="eras-preview"]').exists()).toBe(false)
  })

  it("flags an era starting on a day removed by the era before", async () => {
    const { messages, state } = await mountEras(formEras)

    state.eras[1]!.start = { day: 13, month: state.months[1]!, year: 5 }
    await flushPromises()
    expect(messages()).toEqual([
      "Error: Nouvel Âge starts on a day removed by the era before, which ends its year early."
    ])
  })

  it("picks a date in a panel of the date's year, leap days included", async () => {
    const { wrapper, state, toggle } = await mountEras(formEras)
    await toggle(0)

    const end = wrapper.findAll('[data-testid="era-date-day"]')[1]!
    expect(end.text()).toBe("12 Secundo")
    await end.trigger("click")
    await flushPromises()
    const days = () => [
      ...document.querySelectorAll<HTMLButtonElement>('[data-testid="era-date-day-option"]')
    ]
    // Year 5: no leap day
    expect(days()).toHaveLength(28)
    days()[19]!.click()
    await flushPromises()
    expect(state.eras[0]!.end).toMatchObject({ day: 20, month: state.months[1], year: 5 })

    const endYear = wrapper.findAll<HTMLInputElement>('[data-testid="era-date-year"]')[1]!
    await endYear.setValue("4")
    await end.trigger("click")
    await flushPromises()
    expect(days()).toHaveLength(29)
    expect(days().at(-1)!.title).toBe("Leap day, only in some years")
    expect(state.eras[0]!.end!.year).toBe(4)
  })

  it("tells removed months apart", async () => {
    const { wrapper, state } = await mountEras(formEras)

    await wrapper.setProps({ months: state.months.slice(1) })
    await flushPromises()
    expect(wrapper.find('[data-testid="eras-removed-month"]').text()).toBe(
      "Error: An era starts or ends in Primo. Change the era before removing the month."
    )
    expect(wrapper.find('[data-testid="eras-issue"]').exists()).toBe(false)
  })

  it("removes an era", async () => {
    const { wrapper, state } = await mountEras(formEras)

    await wrapper.find('[aria-label="Remove Âge des Lunes"]').trigger("click")
    await flushPromises()
    expect(state.eras.map((era) => era.acronym)).toEqual(["AN"])
  })
})
