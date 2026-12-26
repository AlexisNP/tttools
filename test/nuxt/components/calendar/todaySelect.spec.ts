import { afterEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarInputTodaySelect } from "#components"
import type { RPGDate } from "@@/models/Date"

// The months as entered in the calendar creation form, in their final order
const availableMonths = [
  { name: "Primo", days: 30, position: 0 },
  { name: "Secundo", days: 28, position: 1 },
  { name: "Tertio", days: 31, position: 2 }
]

afterEach(() => {
  document.body.innerHTML = ""
})

async function mountSelect(today: RPGDate, extraProps: Record<string, unknown> = {}) {
  const wrapper = await mountSuspended(CalendarInputTodaySelect, {
    props: { modelValue: today, availableMonths, "onUpdate:modelValue": vi.fn(), ...extraProps },
    attachTo: document.body
  })
  const open = async () => {
    await wrapper.find('button[aria-haspopup="menu"]').trigger("keydown", { key: "Enter" })
    await flushPromises()
    return [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')].map((i) =>
      i.textContent!.trim()
    )
  }
  const pick = async (name: string) => {
    await open()
    const item = [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (i) => i.textContent?.trim() === name
    )!
    item.click()
    await flushPromises()
  }
  return { wrapper, open, pick }
}

describe("TodaySelect", () => {
  it("stores the picked month as its index in the year (0 = first month)", async () => {
    const today: RPGDate = { day: 1, month: 0, year: 1 }
    const { pick } = await mountSelect(today)

    await pick("Tertio")
    expect(today.month).toBe(2)

    await pick("Primo")
    expect(today.month).toBe(0)
  })

  it("shows the name of the stored month", async () => {
    const { wrapper } = await mountSelect({ day: 1, month: 1, year: 1 })

    expect(wrapper.find('button[aria-haspopup="menu"]').text()).toBe("Secundo")
  })

  it("can pick the last month", async () => {
    // reactive, like the creation form's skeleton, so the label follows the in-place change
    const today = reactive<RPGDate>({ day: 1, month: 0, year: 1 })
    const { wrapper, pick } = await mountSelect(today)

    await pick("Tertio")

    expect(today.month).toBe(2)
    expect(wrapper.find('button[aria-haspopup="menu"]').text()).toBe("Tertio")
  })

  describe("with leap days and extra days", () => {
    // The Feast (a day every 4 years) after Primo, and a leap day in Secundo every 4 years
    const leapProps = {
      availableMonths: [
        { name: "Primo", days: 30, position: 0 },
        { name: "Feast", days: 0, position: 1, kind: "extra" },
        { name: "Secundo", days: 28, position: 2 }
      ],
      leapRules: [
        { month: 1, days: 1, every: 4, offset: 0 },
        { month: 2, days: 1, every: 4, offset: 0 }
      ]
    }

    it("only offers the months that today's year has", async () => {
      expect(await (await mountSelect({ day: 1, month: 0, year: 4 }, leapProps)).open()).toEqual([
        "Primo",
        "Feast",
        "Secundo"
      ])
      document.body.innerHTML = ""
      expect(await (await mountSelect({ day: 1, month: 0, year: 5 }, leapProps)).open()).toEqual([
        "Primo",
        "Secundo"
      ])
    })

    it("limits the day to the month's length that year", async () => {
      const today = reactive<RPGDate>({ day: 29, month: 2, year: 4 })
      const { wrapper } = await mountSelect(today, leapProps)

      expect(wrapper.find('input[name="newMonthCurrentDay"]').attributes("max")).toBe("29")
      today.year = 5
      await flushPromises()
      expect(today).toEqual({ day: 28, month: 2, year: 5 })
      expect(wrapper.find('input[name="newMonthCurrentDay"]').attributes("max")).toBe("28")
    })
  })

  describe("with eras", () => {
    // The Moons from 1 Primo 3 to 12 Secundo 5, ending their year; the New Age from 1 Primo 6
    const eras = [
      {
        name: "Âge des Lunes",
        acronym: "AL",
        start: { day: 1, month: 0, year: 3 },
        end: { day: 12, month: 1, year: 5 },
        resetYears: true,
        endsYear: true
      },
      {
        name: "Nouvel Âge",
        acronym: "AN",
        start: { day: 1, month: 0, year: 6 },
        resetYears: true,
        endsYear: false
      }
    ]

    it("shows today's year in its era", async () => {
      const today = reactive<RPGDate>({ day: 10, month: 1, year: 5 })
      const { wrapper } = await mountSelect(today, { eras })
      const hint = () => wrapper.find('[data-testid="today-era-year"]')

      expect(hint().text()).toBe("That is year 3 AL")
      today.year = 2
      await flushPromises()
      expect(hint().exists()).toBe(false)
    })

    it("leaves out the months an era removes, and moves today out of its removed days", async () => {
      expect(await (await mountSelect({ day: 1, month: 0, year: 5 }, { eras })).open()).toEqual([
        "Primo",
        "Secundo"
      ])
      document.body.innerHTML = ""

      const today = reactive<RPGDate>({ day: 20, month: 1, year: 4 })
      const { wrapper } = await mountSelect(today, { eras })
      today.year = 5
      await flushPromises()
      expect(today).toEqual({ day: 12, month: 1, year: 5 })
      expect(wrapper.find('[data-testid="today-removed"]').exists()).toBe(false)
    })

    it("flags today on a removed day, when the eras change", async () => {
      const { wrapper } = await mountSelect({ day: 20, month: 1, year: 5 }, { eras })

      expect(wrapper.find('[data-testid="today-removed"]').text()).toBe(
        "Error: Today falls on a day an era removes by ending its year early."
      )
    })
  })
})
