import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarInputWeeks } from "#components"
import type { RPGDate } from "@@/models/Date"
import { calendarFrame, weekdayOf } from "#shared/utils/calendarDate"

// The months as the calendar forms hold them, in calendar order: 30 + 28 + 31 = 89 days
const months = [
  { name: "Primo", days: 30, position: 0 },
  { name: "Secundo", days: 28, position: 1 },
  { name: "Tertio", days: 31, position: 2 }
]
const week = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"]

afterEach(() => {
  document.body.innerHTML = ""
})

/** Mounts the input on a form-like state, edited in place like the forms' skeletons */
async function mountWeeks(weekdays: string[], weekStart: number, today: RPGDate) {
  const state = reactive({ weekdays, weekStart, today })
  const wrapper = await mountSuspended(CalendarInputWeeks, {
    props: {
      weekdays: state.weekdays,
      weekStart: state.weekStart,
      today: state.today,
      months,
      "onUpdate:weekStart": (value: number) => {
        state.weekStart = value
        wrapper.setProps({ weekStart: value })
      }
    },
    attachTo: document.body
  })
  /** Today's weekday name, as the calendar will store it */
  const todayName = () =>
    state.weekdays[
      weekdayOf(state.today, calendarFrame(months), state.weekdays.length, state.weekStart)!
    ]
  const pickToday = async (index: number) => {
    wrapper.findComponent({ name: "SelectRoot" }).vm.$emit("update:modelValue", String(index))
    await flushPromises()
  }
  const add = async (name: string) => {
    const input = wrapper.find<HTMLInputElement>("#new-weekday-name")
    await input.setValue(name)
    await input.trigger("keydown", { key: "Enter" })
    await flushPromises()
  }
  return { wrapper, state, todayName, pickToday, add }
}

describe("weeks input", () => {
  it("adds weekdays in order, but not twice nor beyond 14", async () => {
    const { state, add } = await mountWeeks([], 0, { day: 10, month: 1, year: 5 })

    await add(" Lun ")
    await add("Mar")
    await add("Lun")
    expect(state.weekdays).toEqual(["Lun", "Mar"])

    for (let i = 3; i <= 15; i++) await add(`Jour ${i}`)
    expect(state.weekdays).toHaveLength(14)
  })

  it("stores the start weekday that puts today on the chosen weekday", async () => {
    const { state, todayName, pickToday } = await mountWeeks([...week], 0, {
      day: 10,
      month: 1,
      year: 5
    })

    await pickToday(4)
    expect(todayName()).toBe("Ven")
    // 10 Secundo 5 is day 484: (weekStart + 484) % 7 = 4
    expect(state.weekStart).toBe(3)

    await pickToday(0)
    expect(todayName()).toBe("Lun")
  })

  it("keeps an existing calendar's start weekday", async () => {
    const { state } = await mountWeeks([...week], 3, { day: 10, month: 1, year: 5 })

    expect(state.weekStart).toBe(3)
  })

  it("keeps today on its weekday when the list or today change", async () => {
    const { state, todayName, pickToday } = await mountWeeks([...week], 0, {
      day: 10,
      month: 1,
      year: 5
    })
    await pickToday(4)

    // Moved: follows its name
    state.weekdays.splice(4, 1)
    state.weekdays.unshift("Ven")
    await flushPromises()
    expect(todayName()).toBe("Ven")

    // Renamed: keeps its place
    state.weekdays[0] = "Vendredi"
    await flushPromises()
    expect(todayName()).toBe("Vendredi")

    // Other days added or removed
    state.weekdays.push("Extra")
    state.weekdays.splice(3, 1)
    await flushPromises()
    expect(todayName()).toBe("Vendredi")

    // Today moved by the "Today" tab
    state.today.day = 13
    await flushPromises()
    expect(todayName()).toBe("Vendredi")
  })

  it("moves today to the next weekday when its own is removed", async () => {
    const { state, todayName, pickToday } = await mountWeeks([...week], 0, {
      day: 10,
      month: 1,
      year: 5
    })
    await pickToday(2)

    state.weekdays.splice(2, 1)
    await flushPromises()

    expect(todayName()).toBe("Jeu")
  })

  it("stores 0 when the list is emptied", async () => {
    const { state, pickToday } = await mountWeeks([...week], 0, { day: 10, month: 1, year: 5 })
    await pickToday(5)

    state.weekdays.splice(0)
    await flushPromises()

    expect(state.weekStart).toBe(0)
  })
})
