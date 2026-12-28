import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarMenuSubnav } from "#components"
import { useToast } from "~/components/ui/toast"
import type { Calendar } from "@@/models/CalendarConfig"
import { calendar, character } from "../../fixtures"

beforeEach(() => {
  // The components use the app's store: each test sets its calendar and view. The store keeps
  // the viewed date in URL params: start each test from a clean URL
  window.history.replaceState({}, "", "/")
})

afterEach(() => {
  document.body.innerHTML = ""
})

// Primo, Secundo, Tertio; today is 10 Secundo 5
const seasons = [
  { name: "Été", month: 1 },
  { name: "Hiver", month: 2 }
]

async function mountSubnav(data: Calendar) {
  const store = useCalendar()
  store.setActiveCalendar(data)
  store.setViewType("month")
  // The store outlives each test: back to the calendar's today
  store.jumpToDefaultDate()
  const wrapper = await mountSuspended(CalendarMenuSubnav, { attachTo: document.body })
  return { store, wrapper }
}

describe("calendar subnav", () => {
  it("shows the viewed month's season next to the date", async () => {
    const { store, wrapper } = await mountSubnav(calendar({ seasons }))
    const box = () => wrapper.find('[data-testid="current-season"]')

    expect(box().text()).toContain("Été")
    expect(box().attributes("title")).toBe("Season: Été")
    expect(wrapper.find('[data-testid="current-season-inline"]').text()).toBe("Season: Été")

    // Into the next year: winter runs on
    store.incrementViewMonth()
    store.incrementViewMonth()
    await flushPromises()
    expect(store.currentRPGDate).toMatchObject({ month: 0, year: 6 })
    expect(box().text()).toContain("Hiver")
  })

  it("colours the leaf and the phone's square with the season's colour, the box staying neutral", async () => {
    const { store, wrapper } = await mountSubnav(
      calendar({
        seasons: [
          { name: "Été", month: 1, color: "amber" },
          { name: "Hiver", month: 2 }
        ]
      })
    )
    const leaf = () => wrapper.find('[data-testid="current-season-leaf"]')
    const inline = () => wrapper.find('[data-testid="current-season-inline-text"]')

    expect(leaf().classes()).toEqual(expect.arrayContaining(["element-amber", "text-(--fg-color)"]))
    expect(inline().classes()).toEqual(expect.arrayContaining(["bgc", "element-amber"]))
    expect(wrapper.find('[data-testid="current-season"]').classes().join(" ")).not.toMatch(
      /element-/
    )

    // Winter has no colour: a plain, dimmed leaf and no square
    store.incrementViewMonth()
    await flushPromises()
    expect(leaf().classes()).toContain("opacity-60")
    expect(leaf().classes().join(" ")).not.toMatch(/element-/)
    expect(inline().classes()).not.toContain("bgc")
  })

  it("shows a season starting during the month after the one it starts in", async () => {
    const { store, wrapper } = await mountSubnav(
      calendar({
        seasons: [
          { name: "Été", month: 1, color: "amber" },
          { name: "Hiver", month: 2, day: 15, color: "sky" }
        ]
      })
    )
    const box = () => wrapper.find('[data-testid="current-season"]')
    // Secundo: summer from day 1, nothing else
    expect(box().findAll('[data-testid="current-season-arrow"]')).toHaveLength(0)

    store.incrementViewMonth()
    await flushPromises()
    expect(box().attributes("title")).toBe("Season: Été, then Hiver from day 15")
    expect(box().text()).toContain("Season: Été, then Hiver from day 15")
    expect(box().findAll('[data-testid="current-season-arrow"]')).toHaveLength(1)
    const leaves = box().findAll('[data-testid="current-season-leaf"]')
    expect(leaves.map((leaf) => leaf.classes().find((c) => c.startsWith("element-")))).toEqual([
      "element-amber",
      "element-sky"
    ])
    expect(wrapper.find('[data-testid="current-season-inline"]').text()).toBe("Season: Été → Hiver")
    // The phone's square keeps the colour of the season the month starts in
    expect(wrapper.find('[data-testid="current-season-inline-text"]').classes()).toContain(
      "element-amber"
    )
  })

  it("shows no season without seasons, or outside the month view", async () => {
    const { wrapper } = await mountSubnav(calendar())
    expect(wrapper.find('[data-testid="current-season"]').exists()).toBe(false)

    const { store, wrapper: withSeasons } = await mountSubnav(calendar({ seasons }))
    store.setViewType("year")
    await flushPromises()
    expect(withSeasons.find('[data-testid="current-season"]').exists()).toBe(false)
    expect(withSeasons.find('[data-testid="current-season-inline"]').exists()).toBe(false)
  })

  describe("period buttons", () => {
    const moves = ["past-far", "past-near", "future-near", "future-far"]
    const labels = (wrapper: Awaited<ReturnType<typeof mountSubnav>>["wrapper"]) =>
      moves.map((move) => wrapper.find(`[data-testid="subnav-${move}"]`).attributes("aria-label"))

    /** Where each button takes the view from today's month, Secundo 5 */
    async function destinations(
      store: ReturnType<typeof useCalendar>,
      wrapper: Awaited<ReturnType<typeof mountSubnav>>["wrapper"]
    ) {
      const reached = []
      for (const move of moves) {
        store.jumpToDefaultDate()
        await flushPromises()
        await wrapper.find(`[data-testid="subnav-${move}"]`).trigger("click")
        await flushPromises()
        reached.push({ month: store.currentRPGDate.month, year: store.currentRPGDate.year })
      }
      return reached
    }

    it("move the month view by a month or a year", async () => {
      const { store, wrapper } = await mountSubnav(calendar())

      expect(labels(wrapper)).toEqual(["Last year", "Last month", "Next month", "Next year"])
      expect(await destinations(store, wrapper)).toEqual([
        { month: 1, year: 4 },
        { month: 0, year: 5 },
        { month: 2, year: 5 },
        { month: 1, year: 6 }
      ])
    })

    it("move the year view by a year or a decade", async () => {
      const { store, wrapper } = await mountSubnav(calendar())
      store.setViewType("year")
      await flushPromises()

      expect(labels(wrapper)).toEqual(["Last decade", "Last year", "Next year", "Next decade"])
      expect((await destinations(store, wrapper)).map((date) => date.year)).toEqual([-5, 4, 6, 15])
    })
  })

  describe("eras", () => {
    // Today is 10 Secundo 5; the Moons end on 12 Secundo 5, and the New Age starts the next day
    const eras = [
      {
        name: "Âge des Lunes",
        acronym: "AL",
        start: { day: 1, month: 0, year: 3 },
        end: { day: 12, month: 1, year: 5 },
        resetYears: true,
        endsYear: false
      },
      {
        name: "Nouvel Âge",
        acronym: "AN",
        start: { day: 13, month: 1, year: 5 },
        resetYears: true,
        endsYear: false
      }
    ]
    const date = (wrapper: Awaited<ReturnType<typeof mountSubnav>>["wrapper"]) =>
      wrapper.find('[data-testid="subnav-date"]')

    it("shows the years in their eras, and names the eras for the acronyms", async () => {
      const { store, wrapper } = await mountSubnav(calendar({ eras }))

      expect(date(wrapper).text()).toBe("Secundo 3 AL · 1 AN")
      const label = "Era: Âge des Lunes (AL) → Nouvel Âge (AN)"
      expect(date(wrapper).attributes("title")).toBe(label)
      expect(wrapper.find('[data-testid="subnav-eras"]').text()).toBe(label)

      store.decrementViewMonth()
      await flushPromises()
      expect(date(wrapper).text()).toBe("Primo 3 AL")
      expect(date(wrapper).attributes("title")).toBe("Era: Âge des Lunes (AL)")
    })

    it("says when part of the period is outside every era", async () => {
      const { wrapper } = await mountSubnav(calendar({ eras: [eras[0]!] }))

      expect(date(wrapper).text()).toBe("Secundo 3 AL · 5")
      expect(date(wrapper).attributes("title")).toBe("Era: Âge des Lunes (AL) → no era")
    })

    it("names no era outside every era, or without eras", async () => {
      const { store, wrapper } = await mountSubnav(calendar({ eras }))
      store.jumpToDate({ day: 1, month: 0, year: 1 })
      await flushPromises()
      expect(date(wrapper).text()).toBe("Primo 1")
      expect(date(wrapper).attributes("title")).toBeUndefined()
      expect(wrapper.find('[data-testid="subnav-eras"]').exists()).toBe(false)
    })
  })

  describe("event navigation", () => {
    // Founding 1 Primo 5, Long war 20 Primo → 5 Secundo 5, Harvest 10 Secundo 5, Far future
    // 3 Tertio 7; the view opens on Secundo 5
    const button = (wrapper: Awaited<ReturnType<typeof mountSubnav>>["wrapper"], id: string) =>
      wrapper.find(`[data-testid="subnav-${id}-event"]`)

    it("puts the event buttons around the period ones", async () => {
      const { wrapper } = await mountSubnav(calendar())

      expect(wrapper.findAll("nav button").map((b) => b.attributes("data-testid"))).toEqual([
        "subnav-prev-event",
        "subnav-past-far",
        "subnav-past-near",
        "subnav-future-near",
        "subnav-future-far",
        "subnav-next-event"
      ])
      expect(button(wrapper, "prev").attributes("aria-label")).toBe("Previous event")
      expect(button(wrapper, "next").attributes("aria-label")).toBe("Next event")
    })

    it("jumps to the next event, selecting its first day", async () => {
      const { store, wrapper } = await mountSubnav(calendar())

      await button(wrapper, "next").trigger("click")
      await flushPromises()
      expect(store.currentRPGDate).toMatchObject({ month: 2, year: 7 })
      expect(store.selectedDate).toEqual({ day: 3, month: 2, year: 7 })
    })

    it("jumps to the previous event, passing over those in view", async () => {
      const { store, wrapper } = await mountSubnav(calendar())

      await button(wrapper, "prev").trigger("click")
      await flushPromises()
      expect(store.currentRPGDate).toMatchObject({ month: 0, year: 5 })
      expect(store.selectedDate).toEqual({ day: 1, month: 0, year: 5 })
    })

    it("stops at births and deaths, not at birthdays", async () => {
      const { store, wrapper } = await mountSubnav(
        calendar({
          characters: [
            character(1, "Ilse", {
              birth: { day: 12, month: 1, year: 2 },
              death: { day: 20, month: 1, year: 6 }
            })
          ]
        })
      )

      await button(wrapper, "next").trigger("click")
      await flushPromises()
      expect(store.selectedDate).toEqual({ day: 20, month: 1, year: 6 })
    })

    it("stays put and says so when there is no event further", async () => {
      const { store, wrapper } = await mountSubnav(calendar())
      store.jumpToDate({ day: 3, month: 2, year: 7 })
      await flushPromises()

      await button(wrapper, "next").trigger("click")
      await flushPromises()
      expect(store.currentRPGDate).toMatchObject({ month: 2, year: 7 })
      expect(useToast().toasts.value.map((toast) => toast.title)).toContain("No later event")
    })
  })
})
