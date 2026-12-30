import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarInputMoons } from "#components"
import { MOON_COLORS, MOON_MAX } from "@@/models/Moon"
import { NEW_MOON_CYCLE, type FormMoon } from "~/utils/calendar/moonForm"

const mounted: { unmount(): void }[] = []

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.innerHTML = ""
})

/** Primo, Secundo, Tertio (30, 28 and 31 days); today, 10 Secundo 5, is day 484 */
const months = [
  { id: 1, name: "Primo", days: 30, position: 0 },
  { id: 2, name: "Secundo", days: 28, position: 1 },
  { id: 3, name: "Tertio", days: 31, position: 2 }
]
const today = { day: 10, month: 1, year: 5 }

const formMoons = (): FormMoon[] => [
  {
    name: "Semetos",
    cycle: 8,
    shift: 0,
    rounding: "round",
    color: "#fefce8",
    shadowColor: "#5b5e3c",
    hidden: false
  },
  {
    name: "Nox",
    cycle: 45,
    shift: 3,
    rounding: "ceil",
    color: "#e2e8f0",
    shadowColor: "#0f172a",
    hidden: true
  }
]

async function mountMoons(moons: FormMoon[] = []) {
  const state = reactive({ moons })
  const wrapper = await mountSuspended(CalendarInputMoons, {
    props: {
      months,
      today,
      modelValue: state.moons,
      "onUpdate:modelValue": (value: FormMoon[]) => {
        state.moons = value
        wrapper.setProps({ modelValue: value })
      }
    },
    attachTo: document.body
  })
  mounted.push(wrapper)
  const toggle = async (index = -1) => {
    await wrapper.findAll('[data-testid="moon-toggle"]').at(index)!.trigger("click")
    await flushPromises()
  }
  const messages = () => wrapper.findAll('[data-testid="moons-issue"]').map((p) => p.text())
  return { wrapper, state, toggle, messages }
}

describe("moons input", () => {
  it("adds a public moon in unused colours, opened, and clears the name", async () => {
    const { wrapper, state } = await mountMoons()
    const addButton = () => wrapper.find<HTMLButtonElement>('[data-testid="add-moon"]')
    const newName = () => wrapper.find<HTMLInputElement>('[data-testid="new-moon-name"]')
    expect(wrapper.find('[data-testid="moon-list-empty"]').text()).toBe("No moons.")
    expect(addButton().element.disabled).toBe(true)

    await newName().setValue(" Semetos ")
    await addButton().trigger("click")
    await flushPromises()
    expect(state.moons).toEqual([
      {
        name: "Semetos",
        cycle: NEW_MOON_CYCLE,
        shift: 0,
        rounding: "round",
        color: MOON_COLORS[0]![0],
        shadowColor: MOON_COLORS[0]![1],
        hidden: false
      }
    ])
    expect(newName().element.value).toBe("")
    expect(wrapper.find('[data-testid="moon-cycle"]').exists()).toBe(true)

    await newName().setValue("Ilia")
    await newName().trigger("keydown", { key: "Enter" })
    await flushPromises()
    expect(state.moons[1]).toMatchObject({ name: "Ilia", color: MOON_COLORS[1]![0] })
    expect(wrapper.findAll('[data-testid="moon-item"]')).toHaveLength(2)
  })

  it("edits a moon's name, cycle, shift and visibility, and deletes moons", async () => {
    const { wrapper, state, toggle } = await mountMoons(formMoons())
    const names = () => wrapper.findAll<HTMLInputElement>('[data-testid="moon-name"]')
    expect(names().map((input) => input.element.value)).toEqual(["Semetos", "Nox"])
    expect(wrapper.findAll('[data-testid="moon-hidden-mark"]')).toHaveLength(1)

    await names()[0]!.setValue("Semetos la pâle")
    await toggle(0)
    await wrapper.find('[data-testid="moon-cycle"]').setValue("29.53")
    await wrapper.find('[data-testid="moon-shift"]').setValue("-4")
    await wrapper.find('[data-testid="moon-hidden"]').trigger("click")
    await flushPromises()
    expect(state.moons[0]).toMatchObject({
      name: "Semetos la pâle",
      cycle: 29.53,
      shift: -4,
      hidden: true
    })
    expect(wrapper.findAll('[data-testid="moon-hidden-mark"]')).toHaveLength(2)

    await wrapper.findAll('[data-testid="moon-delete"]')[0]!.trigger("click")
    await flushPromises()
    expect(state.moons.map((moon) => moon.name)).toEqual(["Nox"])
  })

  it("previews the phases from today on, and the next full moon", async () => {
    const { wrapper, toggle } = await mountMoons(formMoons())
    await toggle(0)

    // 484 % 8 = 4: full today, full again 8 days on
    const phases = wrapper.findAll('[data-testid="moon-preview-phase"]')
    expect(phases).toHaveLength(8)
    expect(phases[0]!.attributes("title")).toBe("full moon")
    expect(phases[0]!.text()).toContain("10 Secundo 5")
    expect(phases[0]!.find('[data-testid="moon"]').attributes("data-phase")).toBe("4")
    expect(phases[4]!.attributes("title")).toBe("new moon")
    expect(phases[4]!.text()).toContain("14 Secundo 5")
    expect(wrapper.find('[data-testid="moon-next-full"]').text()).toBe(
      "Next full moon: 18 Secundo 5"
    )

    // No preview while the cycle cannot be saved
    await wrapper.find('[data-testid="moon-cycle"]').setValue("")
    expect(wrapper.find('[data-testid="moon-preview"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="moons-invalid-fields"]').exists()).toBe(true)

    // A floored 3-day cycle never shows the full moon
    await wrapper.find('[data-testid="moon-cycle"]').setValue("3")
    // The rounding select of the open moon (its list opens in a portal)
    wrapper.findComponent({ name: "SelectRoot" }).vm.$emit("update:modelValue", "floor")
    await flushPromises()
    expect(wrapper.find('[data-testid="moon-next-full"]').text()).toBe(
      "With this cycle, the full moon is never shown."
    )
  })

  it("picks colours as hex codes", async () => {
    const { wrapper, state, toggle } = await mountMoons(formMoons())
    await toggle(0)

    const trigger = wrapper.find('[data-testid="moon-color"] [data-testid="hex-color"]')
    expect(trigger.text()).toBe("#fefce8")
    await trigger.trigger("click")
    await flushPromises()

    const field = document.querySelector<HTMLInputElement>('[data-testid="hex-color-field"]')!
    expect(field.getAttribute("aria-label")).toBe("Colour of Semetos")
    field.value = "#A1B2C3"
    field.dispatchEvent(new Event("input"))
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }))
    await flushPromises()
    expect(state.moons[0]!.color).toBe("#a1b2c3")
  })

  it("marks each moon with its two colours", async () => {
    const { wrapper, state } = await mountMoons(formMoons())
    const style = () => wrapper.findAll<HTMLElement>('[data-testid="moon-mark"]')[0]!.element.style
    Object.assign(state.moons[0]!, { color: "#a1b2c3", shadowColor: "#010203" })
    await flushPromises()
    expect(wrapper.findAll('[data-testid="moon-mark"]')).toHaveLength(2)
    expect(style().backgroundColor).toBe("#a1b2c3")
    expect(style().borderColor).toBe("#010203")
  })

  it("flags names used twice", async () => {
    const { wrapper, messages } = await mountMoons(formMoons())
    const names = () => wrapper.findAll<HTMLInputElement>('[data-testid="moon-name"]')

    await names()[1]!.setValue(" semetos")
    expect(messages()).toEqual(["Error: semetos has the same name as another moon."])
    expect(names()[1]!.attributes("aria-invalid")).toBe("true")
    expect(names()[0]!.attributes("aria-invalid")).toBeUndefined()
  })

  it("stops adding at 12 moons", async () => {
    const full = Array.from({ length: MOON_MAX }, (_, i) => ({
      ...formMoons()[0]!,
      name: `Lune ${i}`
    }))
    const { wrapper } = await mountMoons(full)

    await wrapper.find('[data-testid="new-moon-name"]').setValue("Une de plus")
    expect(wrapper.find<HTMLButtonElement>('[data-testid="add-moon"]').element.disabled).toBe(true)
    expect(wrapper.find('[data-testid="moon-list-full"]').text()).toBe(
      "A calendar has at most 12 moons."
    )
  })
})
