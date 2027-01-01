import { afterEach, describe, expect, it, vi } from "vitest"
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, readBody } from "h3"
import {
  CalendarFormCreate,
  CalendarFormUpdate,
  CalendarInputLeapRules,
  CalendarInputMonthList
} from "#components"
import type { Calendar } from "@@/models/CalendarConfig"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import {
  MONTHS_MAX,
  MONTH_MAX_DAYS,
  MONTH_NAME_MAX,
  type CalendarMonth
} from "@@/models/CalendarMonth"
import { YEAR_MAX } from "@@/models/Date"
import {
  areValidFormLeapRules,
  areValidFormMonths,
  toFormLeapRules,
  toLeapRules,
  type FormLeapRule
} from "~/utils/calendar/leapRuleForm"
import type { FormSeason } from "~/utils/calendar/seasonForm"
import type { FormEra } from "~/utils/calendar/eraForm"
import type { FormCategory } from "~/utils/category/categoryForm"
import type { FormMoon } from "~/utils/calendar/moonForm"
import type { Moon } from "@@/models/Moon"
import { calendar } from "../../fixtures"

afterEach(() => {
  document.body.innerHTML = ""
})

const months = (): CalendarMonth[] => [
  { name: "Primo", days: 30, position: 0, kind: "month", inWeek: true },
  { name: "Secundo", days: 28, position: 1, kind: "month", inWeek: true },
  { name: "Tertio", days: 31, position: 2, kind: "month", inWeek: true }
]

const manyMonths = (count: number): CalendarMonth[] =>
  Array.from({ length: count }, (_, position) => ({
    name: `Month ${position + 1}`,
    days: 30,
    position,
    kind: "month",
    inWeek: true
  }))

const buttonNamed = (name: string) =>
  [...document.body.querySelectorAll<HTMLButtonElement>("button")].find(
    (button) => button.getAttribute("aria-label") === name
  )!

describe("leap rules in the forms", () => {
  it("point to month objects while edited, and to indexes once stored", () => {
    const list = months()
    const rules = toFormLeapRules([{ month: 1, days: 1, every: 4, offset: 2 }], list)

    expect(rules[0]!.month).toBe(list[1])
    // Secundo moved first: the rule follows it
    expect(toLeapRules(rules, [list[1]!, list[0]!, list[2]!])).toEqual([
      { month: 0, days: 1, every: 4, offset: 2 }
    ])
    // Any year the rule applies to gives its offset
    expect(toLeapRules([{ ...rules[0]!, year: 2026 }], list)[0]!.offset).toBe(2)
    expect(toLeapRules([{ ...rules[0]!, year: -1 }], list)[0]!.offset).toBe(3)
    // Its month removed: the rule goes
    expect(toLeapRules(rules, [list[0]!, list[2]!])).toEqual([])
  })

  it("are checked against the months", () => {
    const list = months()
    const rule = (extra: Partial<FormLeapRule>): FormLeapRule => ({
      month: list[1]!,
      days: 1,
      every: 4,
      year: 0,
      ...extra
    })

    expect(areValidFormLeapRules([rule({})], list)).toBe(true)
    expect(areValidFormLeapRules([rule({ days: 0 })], list)).toBe(false)
    expect(areValidFormLeapRules([rule({ every: 0 })], list)).toBe(false)
    expect(areValidFormLeapRules([rule({ days: -28 })], list)).toBe(false)
  })

  it("need months of a length that suits their kind, one of them a regular month", () => {
    expect(areValidFormMonths(months())).toBe(true)
    expect(
      areValidFormMonths([...months(), { name: "Feast", days: 0, position: 3, kind: "extra" }])
    ).toBe(true)
    expect(areValidFormMonths([{ name: "Feast", days: 2, position: 0, kind: "extra" }])).toBe(false)
    expect(
      areValidFormMonths([...months(), { name: "Feast", days: 12, position: 3, kind: "extra" }])
    ).toBe(false)
    expect(areValidFormMonths([])).toBe(false)
  })

  it("need no more months than a calendar can have", () => {
    expect(areValidFormMonths(manyMonths(MONTHS_MAX))).toBe(true)
    expect(areValidFormMonths(manyMonths(MONTHS_MAX + 1))).toBe(false)
  })
})

describe("month list", () => {
  async function mountList(hasWeeks = true, initial = months()) {
    const list = reactive(initial)
    const wrapper = await mountSuspended(CalendarInputMonthList, {
      props: { modelValue: list, hasWeeks },
      attachTo: document.body
    })
    const add = async (kind: "month" | "extra", name: string, days: number) => {
      wrapper.findComponent({ name: "SelectRoot" }).vm.$emit("update:modelValue", kind)
      await wrapper.find("#new-month-name").setValue(name)
      await wrapper.find("#new-month-days").setValue(String(days))
      await flushPromises()
      const addButton = buttonNamed("Add this month")
      const disabled = addButton.disabled
      addButton.click()
      await flushPromises()
      return !disabled
    }
    return { wrapper, list, add }
  }

  it("adds extra days of 0 to 11 days, and months of 12 days or more", async () => {
    const { list, add } = await mountList()

    expect(await add("extra", "Feast", 0)).toBe(true)
    expect(await add("extra", "Long feast", 12)).toBe(false)
    expect(await add("month", "Short", 11)).toBe(false)
    expect(await add("month", "Quarto", 12)).toBe(true)

    expect(list.map(({ name, days, kind, position }) => [name, days, kind, position])).toEqual([
      ["Primo", 30, "month", 0],
      ["Secundo", 28, "month", 1],
      ["Tertio", 31, "month", 2],
      ["Feast", 0, "extra", 3],
      ["Quarto", 12, "month", 4]
    ])
  })

  it("takes no month once full, and says so", async () => {
    const { wrapper, list, add } = await mountList(true, manyMonths(MONTHS_MAX - 1))
    const full = () => wrapper.find('[data-testid="months-full"]')
    expect(full().exists()).toBe(false)

    expect(await add("month", "Last", 30)).toBe(true)
    expect(full().text()).toBe("A calendar has at most 50 months.")
    expect(await add("month", "One more", 30)).toBe(false)
    expect(list).toHaveLength(MONTHS_MAX)

    buttonNamed("Remove Last from this calendar").click()
    await flushPromises()
    expect(full().exists()).toBe(false)
    expect(await add("month", "One more", 30)).toBe(true)
  })

  it("holds names and lengths to what a month can have", async () => {
    const { wrapper, add } = await mountList()

    expect(wrapper.get("#new-month-name").attributes("maxlength")).toBe(String(MONTH_NAME_MAX))
    expect(wrapper.get("#new-month-days").attributes("max")).toBe(String(MONTH_MAX_DAYS))
    expect(wrapper.get("#month-days-n0").attributes("max")).toBe(String(MONTH_MAX_DAYS))
    expect(wrapper.text()).toContain("A month has 12 to 1000 days.")
    expect(await add("month", "Endless", MONTH_MAX_DAYS + 1)).toBe(false)
    expect(await add("month", "Long", MONTH_MAX_DAYS)).toBe(true)
  })

  it("lets extra days be outside the week, when the calendar has weeks", async () => {
    const { wrapper, list, add } = await mountList()
    await add("extra", "Feast", 1)

    const checkboxes = wrapper.findAll('[data-testid="month-outside-week"]')
    expect(checkboxes).toHaveLength(1)
    await checkboxes[0]!.trigger("click")
    expect(list[3]!.inWeek).toBe(false)

    // Back to a regular month: in the week again
    wrapper.findAllComponents({ name: "SelectRoot" })[4]!.vm.$emit("update:modelValue", "month")
    await flushPromises()
    expect(list[3]).toMatchObject({ kind: "month", inWeek: true })
  })

  it("has no outside-the-week option without weeks", async () => {
    const { wrapper, add } = await mountList(false)
    await add("extra", "Feast", 1)

    expect(wrapper.findAll('[data-testid="month-outside-week"]')).toHaveLength(0)
  })

  // The numbers and drag handles used to be buttons doing nothing, the handles unnamed
  it("names its buttons, its numbers and drag handles not being buttons", async () => {
    const { wrapper } = await mountList()

    const buttons = wrapper.findAll("button")
    expect(buttons.every((b) => b.attributes("aria-label") || b.text().trim())).toBe(true)
    expect(buttons.map((b) => b.text().trim())).not.toContain("1")
    const handles = wrapper.findAll(".handle")
    expect(handles).toHaveLength(3)
    expect(handles.every((h) => h.element.tagName === "SPAN")).toBe(true)
    expect(handles.every((h) => h.attributes("aria-hidden") === "true")).toBe(true)
  })

  it("renumbers positions when a month is removed", async () => {
    const { list } = await mountList()

    buttonNamed("Remove Primo from this calendar").click()
    await flushPromises()

    expect(list.map(({ name, position }) => [name, position])).toEqual([
      ["Secundo", 0],
      ["Tertio", 1]
    ])
  })
})

describe("leap rules input", () => {
  async function mountRules(rules: FormLeapRule[] = []) {
    const state = reactive({ months: months(), rules })
    const wrapper = await mountSuspended(CalendarInputLeapRules, {
      props: {
        modelValue: state.rules,
        months: state.months,
        today: { day: 1, month: 0, year: 3209 },
        "onUpdate:modelValue": (value: FormLeapRule[]) => {
          state.rules = value
          wrapper.setProps({ modelValue: value })
        }
      },
      attachTo: document.body
    })
    return { wrapper, state }
  }

  it("adds a rule of one more day every 4 years, and previews the next leap years", async () => {
    const { wrapper, state } = await mountRules()
    expect(wrapper.find('[data-testid="leap-preview"]').exists()).toBe(false)

    await wrapper.find('[data-testid="add-leap-rule"]').trigger("click")
    await flushPromises()

    expect(state.rules).toEqual([{ month: state.months[0], days: 1, every: 4, year: 0 }])
    const preview = wrapper.find('[data-testid="leap-preview"]').text()
    expect(preview).toContain("3212: 90 days")
    expect(preview).toContain("3224: 90 days")
    expect(preview).toContain("On average, 89.25 days a year.")
  })

  it("flags numbers out of range, and months left too short", async () => {
    const { wrapper, state } = await mountRules()
    await wrapper.find('[data-testid="add-leap-rule"]').trigger("click")
    await flushPromises()

    await wrapper.find('[data-testid="leap-rule-days"]').setValue("0")
    expect(wrapper.find('[data-testid="leap-rules-invalid"]').exists()).toBe(true)

    await wrapper.find('[data-testid="leap-rule-days"]').setValue("-30")
    expect(wrapper.find('[data-testid="leap-rules-invalid"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="leap-rules-too-short"]').text()).toContain("Primo")
    expect(state.rules[0]!.days).toBe(-30)
  })

  it("drops the rules of a removed month", async () => {
    const list = months()
    const { wrapper, state } = await mountRules([{ month: list[1]!, days: 1, every: 4, year: 0 }])
    // The rules point to the state's own months
    state.rules[0]!.month = state.months[1]!

    state.months.splice(1, 1)
    await flushPromises()

    expect(state.rules).toEqual([])
    expect(wrapper.text()).toContain("No leap days")
  })
})

describe("calendar update form", () => {
  // Secundo has 29 days every 4 years; today is 10 Secundo 5; summer from Primo, winter from
  // Tertio
  const leapCalendar = (overrides: Partial<Calendar> = {}): Calendar =>
    calendar({
      months: [
        { id: 1, name: "Primo", days: 30, position: 0, kind: "month", inWeek: true },
        { id: 2, name: "Secundo", days: 28, position: 1, kind: "month", inWeek: true },
        { id: 3, name: "Tertio", days: 31, position: 2, kind: "month", inWeek: true }
      ],
      leapRules: [{ month: 1, days: 1, every: 4, offset: 0 }],
      seasons: [
        { name: "Été", month: 0 },
        { name: "Hiver", month: 2 }
      ],
      ...overrides
    })

  // As the API sends them: null for no end date
  const storedEvents = (): CalendarEvent[] => [
    {
      id: 1,
      title: "Leap feast",
      startDate: { day: 29, month: 1, year: 4 },
      endDate: null as unknown as undefined,
      repeat: { unit: "year", every: 1, until: null }
    },
    { id: 2, title: "In Tertio", startDate: { day: 3, month: 2, year: 5 } }
  ]

  async function mountForm(
    data = leapCalendar(),
    events: CalendarEvent[] | (() => unknown) = storedEvents()
  ) {
    registerEndpoint(
      "/api/calendars/query",
      typeof events === "function" ? events : () => ({ data: { events } })
    )
    let body: Record<string, unknown> | undefined
    registerEndpoint("/api/calendars/42", {
      method: "PATCH",
      handler: async (event) => (body = await readBody(event))
    })
    const wrapper = await mountSuspended(CalendarFormUpdate, {
      props: { calendar: data, world: { id: 7, name: "World" } },
      attachTo: document.body
    })
    await flushPromises()
    const submit = async () => {
      await wrapper.find("form").trigger("submit")
      await flushPromises()
      return body
    }
    const saveButton = () => wrapper.find<HTMLButtonElement>('button[type="submit"]').element
    /** Only the open tab is rendered */
    const openTab = async (name: string) => {
      const tab = wrapper.findAll('[role="tab"]').find((tab) => tab.text().includes(name))!
      await tab.trigger("mousedown", { button: 0 })
      await flushPromises()
    }
    return { wrapper, submit, saveButton, openTab }
  }

  it("warns about events left on days that would no longer exist", async () => {
    const { wrapper, saveButton, openTab } = await mountForm()
    expect(wrapper.find('[data-testid="stranded-events"]').exists()).toBe(false)

    await openTab("Leap days")
    buttonNamed("Remove this leap rule").click()
    await flushPromises()

    const warning = wrapper.find('[data-testid="stranded-events"]').text()
    expect(warning).toContain("1 event falls on a day that would no longer exist")
    expect(warning).toContain("Leap feast")
    expect(warning).not.toContain("In Tertio")
    expect(wrapper.find('[data-testid="broken-events"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="orphans-hint"]').text()).toContain("Orphaned events page")
    // Only a warning: the events are kept
    expect(saveButton().disabled).toBe(false)
  })

  it.each([
    ["fail to load", () => Promise.reject(createError({ statusCode: 500 }))],
    ["come without their calendar", () => ({ data: null })]
  ])("says so when the events %s, and warns about them after a retry", async (_, answer) => {
    const { wrapper, saveButton, openTab } = await mountForm(leapCalendar(), answer)
    const note = () => wrapper.find('[data-testid="events-not-loaded"]')
    await vi.waitFor(() => expect(note().exists()).toBe(true))
    expect(note().text()).toContain("The calendar's events could not be loaded.")
    await openTab("Months")
    buttonNamed("Remove Tertio from this calendar").click()
    await flushPromises()
    expect(wrapper.find('[data-testid="month-has-events"]').exists()).toBe(false)
    expect(saveButton().disabled).toBe(false)

    registerEndpoint("/api/calendars/query", () => ({ data: { events: storedEvents() } }))
    await wrapper.get('[data-testid="events-retry"]').trigger("click")
    await vi.waitFor(() => expect(note().exists()).toBe(false))
    expect(wrapper.find('[data-testid="month-has-events"]').text()).toContain("Tertio")
  })

  it("lets a month with events be removed, its events kept as orphaned events", async () => {
    const { wrapper, submit, saveButton, openTab } = await mountForm()
    expect(wrapper.find('[data-testid="orphans-hint"]').exists()).toBe(false)

    await openTab("Months")
    buttonNamed("Remove Tertio from this calendar").click()
    await flushPromises()
    const warning = wrapper.find('[data-testid="month-has-events"]').text()
    expect(warning).toContain("Tertio holds events. They will be kept as orphaned events")
    expect(wrapper.find('[data-testid="orphans-hint"]').exists()).toBe(true)
    expect(saveButton().disabled).toBe(false)

    const body = await submit()
    expect((body?.months as CalendarMonth[]).map((month) => month.name)).toEqual([
      "Primo",
      "Secundo"
    ])
  })

  it("does not send the events and characters back", async () => {
    const { submit } = await mountForm(
      leapCalendar({
        events: storedEvents(),
        characters: [
          {
            id: 1,
            shortId: "ilse",
            name: "Ilse",
            hidden: false,
            birth: { day: 3, month: 0, year: 1 }
          }
        ]
      })
    )
    const body = await submit()
    expect(body).toHaveProperty("name")
    expect(body).not.toHaveProperty("events")
    expect(body).not.toHaveProperty("characters")
  })

  it("warns apart about events whose dates would no longer fit together", async () => {
    const spanning: CalendarEvent = {
      id: 3,
      title: "Long war",
      startDate: { day: 25, month: 0, year: 5 },
      endDate: { day: 3, month: 1, year: 5 }
    }
    const { wrapper, saveButton, openTab } = await mountForm(leapCalendar(), [
      ...storedEvents(),
      spanning
    ])

    await openTab("Months")
    // Secundo before Primo: the war would end before it starts
    const list = wrapper
      .findComponent(CalendarInputMonthList)
      .props("modelValue") as CalendarMonth[]
    list.splice(0, 2, list[1]!, list[0]!)
    await flushPromises()

    const warning = wrapper.find('[data-testid="broken-events"]').text()
    expect(warning).toContain("1 event's dates would no longer fit together")
    expect(warning).toContain("Long war")
    expect(wrapper.find('[data-testid="stranded-events"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="orphans-hint"]').exists()).toBe(true)
    expect(saveButton().disabled).toBe(false)
  })

  it("sends whether to list the calendar on Explore, unless it was loaded without it", async () => {
    const { wrapper, submit } = await mountForm({ ...leapCalendar(), listOnExplore: false })
    await wrapper.get('[data-testid="calendar-list-on-explore"]').trigger("click")
    expect(await submit()).toMatchObject({ state: "published", listOnExplore: true })
    wrapper.unmount()

    const { submit: submitWithout } = await mountForm()
    expect(await submitWithout()).not.toHaveProperty("listOnExplore")
  })

  it("sends the months with their ids, and today and the leap rules in the new month order", async () => {
    const { wrapper, submit, openTab } = await mountForm()

    await openTab("Months")
    // Primo removed: Secundo (today's month, with the leap rule) becomes the first month
    buttonNamed("Remove Primo from this calendar").click()
    await flushPromises()
    expect(wrapper.find('[data-testid="month-has-today"]').exists()).toBe(false)

    const body = await submit()
    expect(body).toMatchObject({
      months: [
        { id: 2, name: "Secundo", position: 0 },
        { id: 3, name: "Tertio", position: 1 }
      ],
      leapRules: [{ month: 0, days: 1, every: 4, offset: 0 }],
      // Summer's first month removed: it starts with the next one, Secundo
      seasons: [
        { name: "Été", month: 0 },
        { name: "Hiver", month: 1 }
      ],
      today: { day: 10, month: 0, year: 5 },
      worldId: 7
    })
  })

  it("edits the seasons in a tab after the months, and refuses blank names", async () => {
    const { wrapper, submit, saveButton, openTab } = await mountForm()
    const tabs = wrapper.findAll('[role="tab"]').map((tab) => tab.text())
    expect(tabs.indexOf("Seasons")).toBe(tabs.indexOf("Months") + 1)

    await openTab("Seasons")
    const names = wrapper.findAll('[data-testid="season-name"]')
    expect(names.map((name) => (name.element as HTMLInputElement).value)).toEqual(["Été", "Hiver"])

    await names[1]!.setValue(" ")
    expect(saveButton().disabled).toBe(true)
    await names[1]!.setValue("Saison froide")
    expect(saveButton().disabled).toBe(false)

    expect((await submit())!.seasons).toEqual([
      { name: "Été", month: 0 },
      { name: "Saison froide", month: 2 }
    ])
  })

  describe("season start days", () => {
    // Hiver starts on 29 Secundo, a day only leap years have
    const midMonth = () =>
      leapCalendar({
        seasons: [
          { name: "Été", month: 0 },
          { name: "Hiver", month: 1, day: 29 }
        ]
      })

    it("sends them, a leap day included", async () => {
      const { submit, openTab, wrapper } = await mountForm(midMonth())

      await openTab("Seasons")
      expect(wrapper.find('[data-testid="seasons-preview"]').text()).toContain(
        "Hiver: 29 Secundo to 31 Tertio"
      )
      expect((await submit())!.seasons).toEqual([
        { name: "Été", month: 0 },
        { name: "Hiver", month: 1, day: 29 }
      ])
    })

    it("refuses one its month no longer has, once the leap rule goes", async () => {
      const { wrapper, saveButton, openTab } = await mountForm(midMonth())
      expect(saveButton().disabled).toBe(false)

      await openTab("Leap days")
      buttonNamed("Remove this leap rule").click()
      await flushPromises()
      expect(saveButton().disabled).toBe(true)

      await openTab("Seasons")
      expect(wrapper.find('[data-testid="seasons-day-out-of-month"]').text()).toBe(
        "Error: Hiver starts on day 29, but Secundo has 28 days at most."
      )
    })
  })

  it("leaves the seasons out when the calendar was loaded without them", async () => {
    const { wrapper, submit } = await mountForm(leapCalendar({ seasons: undefined }))

    expect(wrapper.findAll('[role="tab"]').map((tab) => tab.text())).not.toContain("Seasons")
    expect(await submit()).not.toHaveProperty("seasons")
  })

  describe("eras", () => {
    // The Moons from 1 Primo 3 to 20 Secundo 5; the New Age from 1 Primo 6. Today is 10 Secundo
    // 5, an event is on 3 Tertio 5
    const moons = {
      name: "Âge des Lunes",
      acronym: "AL",
      start: { day: 1, month: 0, year: 3 },
      end: { day: 20, month: 1, year: 5 },
      resetYears: true,
      endsYear: false
    }
    const newAge = {
      name: "Nouvel Âge",
      acronym: "AN",
      start: { day: 1, month: 0, year: 6 },
      resetYears: true,
      endsYear: false
    }
    const eraCalendar = () => leapCalendar({ eras: [newAge, moons] })
    const form = (wrapper: Awaited<ReturnType<typeof mountForm>>["wrapper"]) =>
      (wrapper.vm.$ as unknown as { setupState: { eras: FormEra[] } }).setupState

    it("edits them in a tab after the seasons", async () => {
      const { wrapper, openTab } = await mountForm(eraCalendar())
      const tabs = wrapper.findAll('[role="tab"]').map((tab) => tab.text())
      expect(tabs.indexOf("Eras")).toBe(tabs.indexOf("Seasons") + 1)

      // In the order they start
      await openTab("Eras")
      expect(
        wrapper
          .findAll<HTMLInputElement>('[data-testid="era-name"]')
          .map((input) => input.element.value)
      ).toEqual(["Âge des Lunes", "Nouvel Âge"])
      expect(wrapper.find('[data-testid="eras-preview"]').text()).toContain(
        "AL: 1 Primo 3 to 20 Secundo 5, years 1 to 3."
      )
    })

    it("sends them, and refuses to remove a month holding an era's date", async () => {
      const { wrapper, submit, saveButton, openTab } = await mountForm(eraCalendar())

      form(wrapper).eras[1]!.name = "Âge Nouveau"
      await flushPromises()
      expect((await submit())!.eras).toEqual([moons, { ...newAge, name: "Âge Nouveau" }])

      await openTab("Months")
      buttonNamed("Remove Primo from this calendar").click()
      await flushPromises()
      expect(wrapper.find('[data-testid="month-has-era"]').text()).toContain("Primo")
      expect(saveButton().disabled).toBe(true)
    })

    it("warns about events on days an era ending its year early removes", async () => {
      const { wrapper, saveButton } = await mountForm(eraCalendar())
      expect(wrapper.find('[data-testid="stranded-events"]').exists()).toBe(false)

      form(wrapper).eras[0]!.endsYear = true
      await flushPromises()
      const warning = wrapper.find('[data-testid="stranded-events"]').text()
      expect(warning).toContain("In Tertio")
      expect(warning).not.toContain("Leap feast")
      expect(saveButton().disabled).toBe(false)
    })

    it("refuses today on a day an era removes", async () => {
      const { wrapper, saveButton } = await mountForm(eraCalendar())

      const [moonsForm] = form(wrapper).eras
      moonsForm!.end!.day = 5
      moonsForm!.endsYear = true
      await flushPromises()
      expect(wrapper.find('[data-testid="today-removed"]').exists()).toBe(true)
      expect(saveButton().disabled).toBe(true)
    })

    it("leaves them out when the calendar was loaded without them", async () => {
      const { wrapper, submit } = await mountForm()

      expect(wrapper.findAll('[role="tab"]').map((tab) => tab.text())).not.toContain("Eras")
      expect(await submit()).not.toHaveProperty("eras")
    })
  })

  describe("categories", () => {
    // The fixture's categories: mort (red), fête (lime), commerce (amber)
    const form = (wrapper: Awaited<ReturnType<typeof mountForm>>["wrapper"]) =>
      (wrapper.vm.$ as unknown as { setupState: { categories: FormCategory[] } }).setupState

    it("edits them in the last tab, sorted by name", async () => {
      const { wrapper, openTab } = await mountForm()
      const tabs = wrapper.findAll('[role="tab"]').map((tab) => tab.text())
      expect(tabs.at(-1)).toBe("Categories")

      await openTab("Categories")
      expect(
        wrapper
          .findAll<HTMLInputElement>('[data-testid="category-name"]')
          .map((input) => input.element.value)
      ).toEqual(["commerce", "fête", "mort"])
    })

    it("sends them with their ids, new ones without, and no events", async () => {
      const { wrapper, submit } = await mountForm()

      const categories = form(wrapper).categories
      categories[0]!.hidden = true
      categories.splice(2, 1)
      categories.push({ name: " Bataille ", color: "red", hidden: false })
      await flushPromises()
      const body = await submit()

      expect(body!.categories).toEqual([
        { id: 3, name: "commerce", color: "amber", hidden: true },
        { id: 2, name: "fête", color: "lime", hidden: false },
        { name: "Bataille", color: "red", hidden: false }
      ])
      expect(body).not.toHaveProperty("events")
    })

    it("warns about the events a deleted category is taken off", async () => {
      const events = storedEvents()
      events[0]!.category = { id: 1, name: "mort", color: "red" }
      events[1]!.category = { id: 2, name: "fête", color: "lime" }
      events[1]!.secondaryCategories = [{ id: 1, name: "mort", color: "red", secret: true }]
      const { wrapper, saveButton } = await mountForm(leapCalendar(), events)
      expect(wrapper.find('[data-testid="category-events"]').exists()).toBe(false)

      const categories = form(wrapper).categories
      categories.splice(
        categories.findIndex((category) => category.id === 1),
        1
      )
      categories.splice(
        categories.findIndex((category) => category.id === 3),
        1
      )
      await flushPromises()

      // Commerce has no events: not listed
      const warning = wrapper.find('[data-testid="category-events"]')
      expect(warning.find("p").text()).toBe("Deleted categories are taken off their events:")
      expect(warning.findAll("li").map((li) => li.text())).toEqual(["mort: 2 events"])
      expect(saveButton().disabled).toBe(false)
    })

    it("refuses two categories with the same name", async () => {
      const { wrapper, saveButton } = await mountForm()

      form(wrapper).categories.push({ name: "MORT", color: "red", hidden: false })
      await flushPromises()
      expect(saveButton().disabled).toBe(true)
    })

    it("leaves them out when the calendar was loaded without them", async () => {
      const { wrapper, submit } = await mountForm(
        leapCalendar({ categories: undefined as unknown as Calendar["categories"] })
      )

      expect(wrapper.findAll('[role="tab"]').map((tab) => tab.text())).not.toContain("Categories")
      expect(await submit()).not.toHaveProperty("categories")
    })
  })

  describe("moons", () => {
    const semetos: Moon = {
      id: 5,
      name: "Semetos",
      cycle: 10,
      shift: 0,
      rounding: "floor",
      color: "#fefce8",
      shadowColor: "#5b5e3c",
      hidden: false
    }
    const nox: Moon = { ...semetos, id: 6, name: "Nox", cycle: 29.53, shift: -3, hidden: true }
    const withMoons = () => leapCalendar({ moons: [semetos, nox] })
    const form = (wrapper: Awaited<ReturnType<typeof mountForm>>["wrapper"]) =>
      (
        wrapper.vm.$ as unknown as {
          setupState: { moons: FormMoon[]; calendarSkeleton: Calendar }
        }
      ).setupState

    it("edits them in a tab before the categories, in their order", async () => {
      const { wrapper, openTab } = await mountForm(withMoons())
      const tabs = wrapper.findAll('[role="tab"]').map((tab) => tab.text())
      expect(tabs.slice(-2)).toEqual(["Moons", "Categories"])

      await openTab("Moons")
      expect(
        wrapper
          .findAll<HTMLInputElement>('[data-testid="moon-name"]')
          .map((input) => input.element.value)
      ).toEqual(["Semetos", "Nox"])
    })

    it("previews them from today, in the new month order", async () => {
      const { wrapper, openTab } = await mountForm(withMoons())
      // Secundo first: today, 10 Secundo 5, is now in month 0
      const months = form(wrapper).calendarSkeleton.months
      months.unshift(months.splice(1, 1)[0]!)
      await flushPromises()

      await openTab("Moons")
      await wrapper.findAll('[data-testid="moon-toggle"]')[0]!.trigger("click")
      await flushPromises()
      expect(wrapper.find('[data-testid="moon-preview-phase"]').text()).toContain("10 Secundo 5")
    })

    it("sends them without ids, in the form's order, names trimmed", async () => {
      const { wrapper, submit } = await mountForm(withMoons())

      const moons = form(wrapper).moons
      moons.reverse()
      moons[0]!.name = " Nox la sombre "
      moons[1]!.cycle = 12.5
      await flushPromises()
      const body = await submit()

      expect(body!.moons).toEqual([
        {
          name: "Nox la sombre",
          cycle: 29.53,
          shift: -3,
          rounding: "floor",
          color: "#fefce8",
          shadowColor: "#5b5e3c",
          hidden: true
        },
        {
          name: "Semetos",
          cycle: 12.5,
          shift: 0,
          rounding: "floor",
          color: "#fefce8",
          shadowColor: "#5b5e3c",
          hidden: false
        }
      ])
    })

    it("refuses a moon without a cycle, or two with the same name", async () => {
      const { wrapper, saveButton } = await mountForm(withMoons())
      const moons = form(wrapper).moons
      expect(saveButton().disabled).toBe(false)

      moons[0]!.cycle = ""
      await flushPromises()
      expect(saveButton().disabled).toBe(true)

      moons[0]!.cycle = 10
      moons[1]!.name = "SEMETOS"
      await flushPromises()
      expect(saveButton().disabled).toBe(true)
    })

    it("leaves them out when the calendar was loaded without them", async () => {
      const { wrapper, submit } = await mountForm()

      expect(wrapper.findAll('[role="tab"]').map((tab) => tab.text())).not.toContain("Moons")
      expect(await submit()).not.toHaveProperty("moons")
    })
  })

  it("refuses to remove today's month", async () => {
    const { wrapper, saveButton, openTab } = await mountForm()

    await openTab("Months")
    buttonNamed("Remove Secundo from this calendar").click()
    await flushPromises()

    // Secundo also has an event
    expect(wrapper.find('[data-testid="month-has-today"]').text()).toContain("Secundo")
    expect(saveButton().disabled).toBe(true)
  })
})

describe("calendar creation form", () => {
  async function mountFilled() {
    const wrapper = await mountSuspended(CalendarFormCreate, {
      props: { worldId: 7 },
      attachTo: document.body
    })
    const form = (wrapper.vm.$ as unknown as { setupState: unknown }).setupState as {
      calendarSkeleton: Calendar
    }
    form.calendarSkeleton.name = "Calendrier"
    form.calendarSkeleton.months.push(...months())
    await flushPromises()
    return { wrapper, form }
  }

  it.each([
    [500, "unknown", "Error: The calendar could not be created. Try again."],
    [
      401,
      "too_many_rows",
      "Error: This world has as many calendars as it can hold. Delete one to create another."
    ]
  ])("stays open and says why on a %i %s", async (statusCode, code, text) => {
    registerEndpoint("/api/calendars/create", {
      method: "POST",
      handler: () => {
        throw createError({ statusCode, data: { errors: [{ path: [], code, message: "" }] } })
      }
    })
    const { wrapper } = await mountFilled()
    expect(wrapper.find('[data-testid="save-error"]').exists()).toBe(false)

    await wrapper.get("form").trigger("submit")

    await vi.waitFor(() => expect(wrapper.get('[data-testid="save-error"]').text()).toBe(text))
    expect(wrapper.emitted("on-close")).toBeUndefined()
    expect(wrapper.get<HTMLButtonElement>('button[type="submit"]').element.disabled).toBe(false)
  })

  it("lists the calendar on Explore only when asked", async () => {
    const bodies: Record<string, unknown>[] = []
    registerEndpoint("/api/calendars/create", {
      method: "POST",
      handler: async (event) => {
        bodies.push(await readBody(event))
        return {}
      }
    })
    const { wrapper, form } = await mountFilled()
    const explore = '[data-testid="calendar-list-on-explore"]'
    expect(wrapper.find(explore).exists()).toBe(false)

    await wrapper.get("form").trigger("submit")
    await vi.waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({ state: "draft", listOnExplore: false })

    form.calendarSkeleton.state = "published"
    await flushPromises()
    await wrapper.get(explore).trigger("click")
    await wrapper.get("form").trigger("submit")
    await vi.waitFor(() => expect(bodies).toHaveLength(2))
    expect(bodies[1]).toMatchObject({ state: "published", listOnExplore: true })
  })

  it("refuses a name or a current year past the limits", async () => {
    const { wrapper, form } = await mountFilled()
    const saveButton = () => wrapper.get<HTMLButtonElement>('button[type="submit"]').element

    expect(wrapper.get("#new-calendar-name").attributes("maxlength")).toBe("120")
    form.calendarSkeleton.today.year = YEAR_MAX
    await flushPromises()
    expect(saveButton().disabled).toBe(false)
    form.calendarSkeleton.today.year = -YEAR_MAX - 1
    await flushPromises()
    expect(saveButton().disabled).toBe(true)
  })

  it("sends extra days, leap rules and seasons, months by index", async () => {
    let body: Record<string, unknown> | undefined
    registerEndpoint("/api/calendars/create", {
      method: "POST",
      handler: async (event) => (body = await readBody(event))
    })
    const wrapper = await mountSuspended(CalendarFormCreate, {
      props: { worldId: 7 },
      attachTo: document.body
    })
    // The form's state: filling the months through the inputs is tested above
    const form = (wrapper.vm.$ as unknown as { setupState: unknown }).setupState as {
      calendarSkeleton: Calendar
      leapRules: FormLeapRule[]
      seasons: FormSeason[]
      eras: FormEra[]
      categories: FormCategory[]
      moons: FormMoon[]
    }

    form.calendarSkeleton.name = "Leap calendar"
    form.calendarSkeleton.months.push(
      { name: "Primo", days: 30, position: 0, kind: "month", inWeek: true },
      { name: "Feast", days: 0, position: 1, kind: "extra", inWeek: true }
    )
    await flushPromises()
    form.leapRules.push({ month: form.calendarSkeleton.months[1]!, days: 1, every: 4, year: 2 })
    form.seasons.push(
      { name: "Hiver ", month: form.calendarSkeleton.months[1]! },
      { name: "Été", month: form.calendarSkeleton.months[0]! }
    )
    form.eras.push({
      name: "Âge des Lunes ",
      acronym: "AL",
      start: { day: 1, month: form.calendarSkeleton.months[0]!, year: 0 },
      resetYears: true,
      endsYear: false
    })
    form.categories.push({ name: "Fête ", color: "lime", hidden: true })
    form.moons.push({
      name: " Semetos",
      cycle: 10,
      shift: 2,
      rounding: "ceil",
      color: "#fefce8",
      shadowColor: "#5b5e3c",
      hidden: true
    })
    await flushPromises()

    await wrapper.find("form").trigger("submit")
    await flushPromises()

    expect(body).toMatchObject({
      name: "Leap calendar",
      months: [
        { name: "Primo", position: 0, kind: "month" },
        { name: "Feast", position: 1, kind: "extra", days: 0 }
      ],
      leapRules: [{ month: 1, days: 1, every: 4, offset: 2 }],
      seasons: [
        { name: "Été", month: 0 },
        { name: "Hiver", month: 1 }
      ],
      eras: [
        {
          name: "Âge des Lunes",
          acronym: "AL",
          start: { day: 1, month: 0, year: 0 },
          resetYears: true,
          endsYear: false
        }
      ],
      categories: [{ name: "Fête", color: "lime", hidden: true }],
      moons: [
        {
          name: "Semetos",
          cycle: 10,
          shift: 2,
          rounding: "ceil",
          color: "#fefce8",
          shadowColor: "#5b5e3c",
          hidden: true
        }
      ],
      worldId: 7
    })
  })

  it("refuses today on a day an era removes", async () => {
    const wrapper = await mountSuspended(CalendarFormCreate, {
      props: { worldId: 7 },
      attachTo: document.body
    })
    const form = (wrapper.vm.$ as unknown as { setupState: unknown }).setupState as {
      calendarSkeleton: Calendar
      eras: FormEra[]
    }
    const saveButton = () => wrapper.find<HTMLButtonElement>('button[type="submit"]').element

    form.calendarSkeleton.name = "Calendrier"
    form.calendarSkeleton.months.push({
      name: "Primo",
      days: 30,
      position: 0,
      kind: "month",
      inWeek: true
    })
    await flushPromises()
    form.calendarSkeleton.today = { day: 20, month: 0, year: 0 }
    form.eras.push({
      name: "Âge des Lunes",
      acronym: "AL",
      start: { day: 1, month: form.calendarSkeleton.months[0]!, year: 0 },
      end: { day: 25, month: form.calendarSkeleton.months[0]!, year: 0 },
      resetYears: false,
      endsYear: true
    })
    await flushPromises()
    expect(saveButton().disabled).toBe(false)

    form.eras[0]!.end!.day = 10
    await flushPromises()
    expect(saveButton().disabled).toBe(true)
  })
})
