import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { h, reactive } from "vue"
import { CalendarInputAccordionList } from "#components"

interface Item {
  name: string
  hidden?: boolean
}

const mounted: { unmount(): void }[] = []

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.innerHTML = ""
})

/** The list with the categories' labels; its slot shows each item's index and id */
async function mountList(
  items: Item[] = [],
  props: Record<string, unknown> = {},
  slots: Record<string, unknown> = {}
) {
  const state = reactive({ items })
  const wrapper = await mountSuspended(CalendarInputAccordionList, {
    props: {
      kind: "category",
      i18nPrefix: "entity.category.form",
      max: 3,
      nameMax: 10,
      create: (name: string): Item | undefined =>
        name === "Refused" ? undefined : { name, hidden: false },
      nameInvalid: (item: Item) => !item.name.trim(),
      modelValue: state.items,
      "onUpdate:modelValue": (value: Item[]) => {
        state.items = value
        wrapper.setProps({ modelValue: value })
      },
      ...props
    },
    slots: {
      default: ({ index, id }: { index: number; id: string }) =>
        h("p", { "data-testid": "options", id }, `Options ${index}`),
      ...slots
    },
    attachTo: document.body
  })
  mounted.push(wrapper)

  const byTestId = (id: string) => wrapper.findAll(`[data-testid="${id}"]`)
  async function type(name: string) {
    await byTestId("new-category-name")[0]!.setValue(name)
  }
  async function add(name: string) {
    await type(name)
    await byTestId("add-category")[0]!.trigger("click")
    await flushPromises()
  }
  const optionIds = () => byTestId("options").map((options) => options.attributes("id"))

  return { wrapper, state, byTestId, type, add, optionIds }
}

describe("accordion list", () => {
  it("shows its labels, and says when it is empty", async () => {
    const { wrapper, byTestId } = await mountList()

    expect(wrapper.text()).toContain("New event category:")
    expect(byTestId("add-category")[0]!.attributes("aria-label")).toBe("Add a category")
    expect(byTestId("category-list-empty")[0]!.text()).toBe("No categories.")
    expect(byTestId("category-list").length).toBe(0)
  })

  it("adds an item from its trimmed name, open, then clears and focuses the field", async () => {
    const { state, byTestId, add } = await mountList([{ name: "Fête" }])

    await add("  Guerre ")

    expect(state.items).toEqual([{ name: "Fête" }, { name: "Guerre", hidden: false }])
    expect(byTestId("options").map((options) => options.text())).toEqual(["Options 1"])
    const field = byTestId("new-category-name")[0]!.element as HTMLInputElement
    expect(field.value).toBe("")
    expect(document.activeElement).toBe(field)
  })

  it("adds with Enter, but not a blank name nor an item `create` refuses", async () => {
    const { state, byTestId, type, add } = await mountList()

    await type("   ")
    expect(byTestId("add-category")[0]!.attributes("disabled")).toBeDefined()

    await add("Refused")
    expect(state.items).toEqual([])

    await type("Guerre")
    await byTestId("new-category-name")[0]!.trigger("keydown", { key: "Enter" })
    await flushPromises()
    expect(state.items.map((item) => item.name)).toEqual(["Guerre"])
  })

  it("stops adding when full or when told to", async () => {
    const full = await mountList([{ name: "A" }, { name: "B" }, { name: "C" }])
    await full.type("D")
    expect(full.byTestId("add-category")[0]!.attributes("disabled")).toBeDefined()
    expect(full.byTestId("category-list-full")[0]!.text()).toBe(
      "A calendar has at most 3 categories."
    )

    const disabled = await mountList([], { addDisabled: true })
    await disabled.type("D")
    expect(disabled.byTestId("add-category")[0]!.attributes("disabled")).toBeDefined()
    expect(disabled.byTestId("category-list-full").length).toBe(0)
  })

  it("puts a mark before the name, and nothing without the slot", async () => {
    const nextToToggle = (list: Awaited<ReturnType<typeof mountList>>) =>
      list.byTestId("category-toggle")[0]!.element.nextElementSibling!
    const plain = nextToToggle(await mountList([{ name: "Fête" }]))
    expect(plain.querySelector("input")).not.toBeNull()

    const marked = await mountList(
      [{ name: "Fête" }],
      {},
      {
        mark: ({ item }: { item: Item }) => h("i", `Mark of ${item.name}`)
      }
    )
    expect(nextToToggle(marked).textContent).toBe("Mark of Fête")
  })

  it("fills its description with the values it is given", async () => {
    const { wrapper } = await mountList([], {
      i18nPrefix: "entity.character.category.form",
      i18nValues: { world: "Léïm", max: 10 }
    })
    expect(wrapper.text()).toContain("Each character of Léïm can have up to 10 categories.")
  })

  it("names each item's toggle and delete button after it, or as unnamed", async () => {
    const { byTestId } = await mountList([{ name: "Fête" }, { name: " " }])

    expect(byTestId("category-toggle").map((toggle) => toggle.text())).toEqual([
      "Show or hide the options of Fête",
      "Show or hide the options of Unnamed category"
    ])
    expect(byTestId("category-delete").map((button) => button.attributes("aria-label"))).toEqual([
      "Delete Fête",
      "Delete Unnamed category"
    ])
  })

  it("edits names, flags the wrong ones and marks hidden items", async () => {
    const { state, byTestId } = await mountList([{ name: "Fête", hidden: true }, { name: "" }], {
      errorsId: "list-errors"
    })

    const names = byTestId("category-name")
    expect(names.map((name) => name.attributes("aria-invalid"))).toEqual([undefined, "true"])
    expect(names.map((name) => name.attributes("aria-describedby"))).toEqual([
      undefined,
      "list-errors"
    ])
    expect(byTestId("category-hidden-mark").length).toBe(1)
    expect(byTestId("category-hidden-mark")[0]!.attributes("aria-label")).toBe(
      "Hidden from viewers"
    )

    await names[0]!.setValue("Fêtes")
    expect(state.items[0]!.name).toBe("Fêtes")
  })

  it("keeps each item's id and open state when an item before it is deleted", async () => {
    const { state, byTestId, add, optionIds } = await mountList()
    await add("A")
    await add("B")
    const [, idOfB] = optionIds()

    await byTestId("category-delete")[0]!.trigger("click")
    await flushPromises()

    expect(state.items.map((item) => item.name)).toEqual(["B"])
    expect(optionIds()).toEqual([idOfB])
  })
})
