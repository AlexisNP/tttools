import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarInputRPGDate } from "#components"
import { YEAR_MAX, type RPGDate } from "@@/models/Date"
import { calendar } from "../../fixtures"

const body = () => document.body

beforeEach(() => {
  useCalendar().setActiveCalendar(calendar())
})

const mounted: { unmount(): void }[] = []

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.innerHTML = ""
})

async function mountDate(props: Record<string, unknown> = {}) {
  const onUpdate = vi.fn()
  const wrapper = await mountSuspended(CalendarInputRPGDate, {
    props: { ...props, "onUpdate:modelValue": onUpdate },
    attachTo: document.body
  })
  mounted.push(wrapper)
  // The date (the popover's trigger) and the button clearing it, side by side
  const inner = () => wrapper.findAll("div.flex > button")
  return { wrapper, onUpdate, inner }
}

describe("RPGDate input", () => {
  it("shows the placeholder when empty", async () => {
    const { wrapper } = await mountDate({
      modelValue: null,
      placeholder: "Start date"
    })

    expect(wrapper.text()).toContain("Start date")
  })

  it("fills in today's date on first click", async () => {
    const { onUpdate, inner } = await mountDate({
      modelValue: null,
      placeholder: "Start date"
    })

    await inner()[0]!.trigger("click")

    expect(onUpdate).toHaveBeenCalledWith({ day: 10, month: 1, year: 5 })
  })

  it("fills in the initial date when one is given", async () => {
    const { onUpdate, inner } = await mountDate({
      modelValue: null,
      initialDate: { day: 3, month: 2, year: 7 }
    })

    await inner()[0]!.trigger("click")

    expect(onUpdate).toHaveBeenCalledWith({ day: 3, month: 2, year: 7 })
  })

  it("shows the date with the month's name", async () => {
    const { wrapper } = await mountDate({
      modelValue: { day: 3, month: 2, year: 7 }
    })

    expect(wrapper.text()).toContain("3 Tertio 7")
  })

  it("can be cleared, unless required", async () => {
    const optional = await mountDate({ modelValue: { day: 3, month: 2, year: 7 } })
    await optional.inner()[1]!.trigger("click")
    expect(optional.onUpdate).toHaveBeenCalledWith(null)

    const required = await mountDate({ modelValue: { day: 3, month: 2, year: 7 }, required: true })
    expect(required.inner()).toHaveLength(1)
  })

  // The trigger used to be a button holding both: three stops for the keyboard, nested buttons
  it("has the date and its clear button side by side, the clear button named", async () => {
    const { wrapper, onUpdate, inner } = await mountDate({
      modelValue: { day: 3, month: 2, year: 7 }
    })

    expect(wrapper.findAll("button")).toHaveLength(2)
    expect(wrapper.find("button button").exists()).toBe(false)
    expect(inner()[1]!.attributes("aria-label")).toBe("Clear the date")

    // Clearing does not open the date's popover
    await inner()[1]!.trigger("click")
    await flushPromises()
    expect(onUpdate).toHaveBeenCalledWith(null)
    expect(inner()[0]!.attributes("aria-expanded")).toBe("false")
  })

  it("lists the days of the date's month and picks one", async () => {
    const date: RPGDate = { day: 3, month: 1, year: 5 }
    const { wrapper } = await mountDate({ modelValue: date })

    await wrapper.find("button").trigger("click")
    await flushPromises()

    const dayButtons = [...body().querySelectorAll<HTMLButtonElement>(".grid-cols-7 button")]
    expect(dayButtons).toHaveLength(28) // Secundo
    dayButtons[14]!.click()

    expect(date.day).toBe(15)
  })

  describe("with leap days and extra days", () => {
    // Primo, the Feast (a day every 4 years), Secundo (29 days every 4 years), Tertio
    beforeEach(() => {
      useCalendar().setActiveCalendar(
        calendar({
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
      )
    })

    const open = async (date: RPGDate) => {
      const { wrapper } = await mountDate({ modelValue: date })
      await wrapper.find("button").trigger("click")
      await flushPromises()
    }
    const dayButtons = () => [...body().querySelectorAll<HTMLButtonElement>(".grid-cols-7 button")]
    const monthNames = async () => {
      body()
        .querySelector<HTMLElement>('[role="combobox"]')!
        .dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
      await flushPromises()
      return [...body().querySelectorAll('[role="option"]')].map((option) =>
        option.textContent!.trim().replace(/\s+/g, " ")
      )
    }

    it("offers the leap day in leap years only, marked", async () => {
      await open({ day: 3, month: 2, year: 4 })

      expect(dayButtons()).toHaveLength(29)
      expect(dayButtons().at(-1)!.title).toBe("Leap day, only in some years")
      expect(dayButtons().filter((button) => button.title)).toHaveLength(1)
    })

    it("offers extra days in the years that have them, labelled", async () => {
      await open({ day: 3, month: 2, year: 4 })
      expect(await monthNames()).toEqual([
        "Primo",
        "Feast · Days outside the months",
        "Secundo",
        "Tertio"
      ])
    })

    it("leaves extra days out of the other years", async () => {
      await open({ day: 3, month: 2, year: 5 })
      expect(await monthNames()).toEqual(["Primo", "Secundo", "Tertio"])
    })

    it("moves to the nearest date that exists when the year changes", async () => {
      const leapDay = reactive<RPGDate>({ day: 29, month: 2, year: 4 })
      await mountDate({ modelValue: leapDay })

      leapDay.year = 5
      await flushPromises()
      expect(leapDay).toEqual({ day: 28, month: 2, year: 5 })

      const feast = reactive<RPGDate>({ day: 1, month: 1, year: 8 })
      await mountDate({ modelValue: feast })

      feast.year = 9
      await flushPromises()
      expect(feast).toEqual({ day: 1, month: 2, year: 9 })
    })
  })
})

describe("RPGDate input with eras", () => {
  // Today is 10 Secundo 5, year 3 of the Moons. The Moons end on 12 Secundo 5, and the year with
  // them; the New Age starts on 1 Primo 6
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

  beforeEach(() => {
    useCalendar().setActiveCalendar(calendar({ eras: [newAge, moons] }))
  })

  const open = async (date: RPGDate) => {
    const model = reactive<RPGDate>({ ...date })
    const { wrapper } = await mountDate({ modelValue: model })
    await wrapper.find("button").trigger("click")
    await flushPromises()
    return model
  }
  const yearInput = () => body().querySelector<HTMLInputElement>('[data-testid="date-year"]')!
  const eraSelect = () => body().querySelector<HTMLElement>('[data-testid="date-era"]')
  const hint = () => body().querySelector('[data-testid="date-era-year"]')?.textContent?.trim()

  const typeYear = async (year: string) => {
    yearInput().value = year
    yearInput().dispatchEvent(new Event("input"))
    await flushPromises()
  }
  const openEras = async () => {
    eraSelect()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
    await flushPromises()
    return [...body().querySelectorAll<HTMLElement>('[role="option"]')]
  }
  const pickEra = async (name: string) => {
    const option = (await openEras()).find((option) => option.textContent!.includes(name))!
    option.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
    await flushPromises()
  }

  it("shows the year in the date's era", async () => {
    await open({ day: 10, month: 1, year: 5 })

    expect(yearInput().value).toBe("3")
    expect(eraSelect()!.textContent).toContain("Âge des Lunes (AL)")
    expect(hint()).toBeUndefined()
  })

  it("leaves the date alone for a year past the limit, counted from the era's start", async () => {
    const model = await open({ day: 1, month: 0, year: 7 })
    const last = YEAR_MAX - 5
    expect(yearInput().max).toBe(String(last))

    await typeYear(String(last))
    expect(model.year).toBe(YEAR_MAX)
    expect(yearInput().getAttribute("aria-invalid")).toBeNull()

    await typeYear(String(last + 1))
    expect(model.year).toBe(YEAR_MAX)
    expect(yearInput().getAttribute("aria-invalid")).toBe("true")
  })

  it("stays within the limit when the year is read in another era's count", async () => {
    const model = await open({ day: 1, month: 0, year: 7 })
    await pickEra("No era")
    await typeYear(String(YEAR_MAX))
    await pickEra("Nouvel Âge")

    expect(model.year).toBe(YEAR_MAX)
    expect(yearInput().value).toBe(String(YEAR_MAX - 5))
  })

  it("lists the eras in order, after plain years", async () => {
    await open({ day: 10, month: 1, year: 5 })

    expect((await openEras()).map((option) => option.textContent!.trim())).toEqual([
      "No era (plain years)",
      "Âge des Lunes (AL)",
      "Nouvel Âge (AN)"
    ])
  })

  it("shows plain years outside every era", async () => {
    await open({ day: 1, month: 0, year: 1 })

    expect(yearInput().value).toBe("1")
    expect(eraSelect()!.textContent).toContain("No era")
  })

  it("reads the typed year in the chosen era", async () => {
    const date = await open({ day: 10, month: 1, year: 5 })

    await typeYear("2")
    expect(date).toEqual({ day: 10, month: 1, year: 4 })

    // Nothing changes until the field reads as a year again
    await typeYear("")
    expect(date.year).toBe(4)
    expect(yearInput().value).toBe("")
  })

  it("tells the year in its own era when the typed one leaves the chosen era", async () => {
    const date = await open({ day: 10, month: 1, year: 5 })

    await typeYear("5")
    expect(date).toEqual({ day: 10, month: 1, year: 7 })
    expect(yearInput().value).toBe("5")
    expect(hint()).toBe("That is year 2 AN")
  })

  it("keeps the year's number when another era is picked", async () => {
    const date = await open({ day: 10, month: 1, year: 5 })

    await pickEra("Nouvel Âge")
    expect(date).toEqual({ day: 10, month: 1, year: 8 })
    expect(yearInput().value).toBe("3")
    expect(hint()).toBeUndefined()

    await pickEra("No era")
    expect(date).toEqual({ day: 10, month: 1, year: 3 })
  })

  it("moves the date into the picked era when the year falls outside it", async () => {
    const early = await open({ day: 5, month: 2, year: -5 })
    await pickEra("Âge des Lunes")
    expect(early).toEqual(moons.start)
    expect(yearInput().value).toBe("1")

    mounted.splice(0).forEach((wrapper) => wrapper.unmount())
    const late = await open({ day: 20, month: 2, year: 15 })
    await pickEra("Âge des Lunes")
    expect(late).toEqual(moons.end)
    expect(yearInput().value).toBe("3")
  })

  it("leaves out the days and months an era ending its year early removes", async () => {
    await open({ day: 3, month: 1, year: 5 })

    expect(body().querySelectorAll(".grid-cols-7 button")).toHaveLength(12)

    body()
      .querySelector<HTMLElement>('[role="combobox"]:not([data-testid])')!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
    await flushPromises()
    expect(
      [...body().querySelectorAll('[role="option"]')].map((o) => o.textContent!.trim())
    ).toEqual(["Primo", "Secundo"])
  })

  it("moves a removed day to the year's last day when the year changes", async () => {
    const date = await open({ day: 20, month: 2, year: 4 })

    // Year 3 of the Moons is plain year 5, cut short after 12 Secundo
    await typeYear("3")
    expect(date).toEqual(moons.end)
    expect(yearInput().value).toBe("3")
  })

  it("has no era field in a calendar without eras", async () => {
    useCalendar().setActiveCalendar(calendar())
    await open({ day: 10, month: 1, year: 5 })

    expect(eraSelect()).toBeNull()
    expect(yearInput().value).toBe("5")
  })
})
