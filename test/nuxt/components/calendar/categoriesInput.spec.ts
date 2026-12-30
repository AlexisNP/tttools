import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { CalendarInputCategories } from "#components"
import { CATEGORY_MAX } from "@@/models/Category"
import { rpgColors } from "@@/models/Color"
import {
  areValidFormCategories,
  deletedCategories,
  formCategoryIssues,
  isValidFormCategory,
  newCategoryColor,
  toCategories,
  toFormCategories,
  type FormCategory
} from "~/utils/category/categoryForm"

const mounted: { unmount(): void }[] = []

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.innerHTML = ""
})

const formCategories = (): FormCategory[] => [
  { id: 2, name: "Décès", color: "black", hidden: false },
  { id: 1, name: "Naissance", color: "lime", hidden: true }
]

describe("categories in the forms", () => {
  it("are sorted by name, with a colour and a hidden flag, then sent in the forms' order", () => {
    const form = toFormCategories([
      { id: 1, name: "Naissance", color: "lime", hidden: true },
      { id: 2, name: "décès" },
      { id: 3, name: "Bataille", color: "red", hidden: false }
    ])

    expect(form).toEqual([
      { id: 3, name: "Bataille", color: "red", hidden: false },
      { id: 2, name: "décès", color: "black", hidden: false },
      { id: 1, name: "Naissance", color: "lime", hidden: true }
    ])

    form.push({ name: "  Fête ", color: "amber", hidden: false })
    expect(toCategories(form)).toEqual([
      { id: 3, name: "Bataille", color: "red", hidden: false },
      { id: 2, name: "décès", color: "black", hidden: false },
      { id: 1, name: "Naissance", color: "lime", hidden: true },
      { name: "Fête", color: "amber", hidden: false }
    ])
  })

  it("need a name of 1 to 64 characters, used once", () => {
    const category = (name: string): FormCategory => ({ name, color: "red", hidden: false })

    expect(isValidFormCategory(category(" Fête "))).toBe(true)
    expect(isValidFormCategory(category("  "))).toBe(false)
    expect(isValidFormCategory(category("x".repeat(65)))).toBe(false)

    const twice = [category("Fête"), category(" FÊTE")]
    expect(formCategoryIssues(twice)).toEqual([{ code: "same_name", category: 1, field: "name" }])
    expect(areValidFormCategories(twice)).toBe(false)
    expect(areValidFormCategories(formCategories())).toBe(true)
    expect(areValidFormCategories([category("Fête"), category("")])).toBe(false)

    const tooMany = Array.from({ length: CATEGORY_MAX + 1 }, (_, i) => category(`C${i}`))
    expect(areValidFormCategories(tooMany)).toBe(false)
    expect(areValidFormCategories(tooMany.slice(1))).toBe(true)
  })

  it("tell which stored categories saving deletes", () => {
    const stored = [
      { id: 1, name: "Naissance" },
      { id: 2, name: "Décès" },
      { id: 3, name: "Bataille" }
    ]

    expect(deletedCategories(stored, formCategories())).toEqual([{ id: 3, name: "Bataille" }])
    expect(deletedCategories(stored, [])).toEqual(stored)
  })

  it("give a new category the first colour no other one has", () => {
    expect(newCategoryColor([])).toBe(rpgColors[0])
    expect(
      newCategoryColor([
        { name: "A", color: rpgColors[0], hidden: false },
        { name: "B", color: rpgColors[2], hidden: false }
      ])
    ).toBe(rpgColors[1])
    expect(
      newCategoryColor(rpgColors.map((color) => ({ name: color, color, hidden: false })))
    ).toBe("black")
  })
})

describe("categories input", () => {
  async function mountCategories(categories: FormCategory[] = [], props = {}) {
    const state = reactive({ categories })
    const wrapper = await mountSuspended(CalendarInputCategories, {
      props: {
        modelValue: state.categories,
        "onUpdate:modelValue": (value: FormCategory[]) => {
          state.categories = value
          wrapper.setProps({ modelValue: value })
        },
        ...props
      },
      attachTo: document.body
    })
    mounted.push(wrapper)
    const toggle = async (index = -1) => {
      await wrapper.findAll('[data-testid="category-toggle"]').at(index)!.trigger("click")
      await flushPromises()
    }
    const messages = () => wrapper.findAll('[data-testid="categories-issue"]').map((p) => p.text())
    return { wrapper, state, toggle, messages }
  }

  it("adds a public category in an unused colour, opened, and clears the name", async () => {
    const { wrapper, state } = await mountCategories()
    const addButton = () => wrapper.find<HTMLButtonElement>('[data-testid="add-category"]')
    const newName = () => wrapper.find<HTMLInputElement>('[data-testid="new-category-name"]')
    expect(wrapper.find('[data-testid="category-list-empty"]').text()).toBe("No categories.")
    expect(addButton().element.disabled).toBe(true)

    await newName().setValue(" Naissance ")
    await addButton().trigger("click")
    await flushPromises()
    expect(state.categories).toEqual([{ name: "Naissance", color: rpgColors[0], hidden: false }])
    expect(newName().element.value).toBe("")
    expect(wrapper.find('[data-testid="category-hidden"]').exists()).toBe(true)

    await newName().setValue("Décès")
    await newName().trigger("keydown", { key: "Enter" })
    await flushPromises()
    expect(state.categories[1]).toEqual({ name: "Décès", color: rpgColors[1], hidden: false })
    expect(wrapper.findAll('[data-testid="category-item"]')).toHaveLength(2)
  })

  it("marks each category with its colour, and follows a new one", async () => {
    const { wrapper, state } = await mountCategories(formCategories())
    const marks = () =>
      wrapper
        .findAll('[data-testid="category-mark"]')
        .map((mark) => mark.classes().find((name) => name.startsWith("element-")))
    expect(marks()).toEqual(["element-black", "element-lime"])

    state.categories[0]!.color = "red"
    await flushPromises()
    expect(marks()).toEqual(["element-red", "element-lime"])
  })

  it("speaks of a world's characters when it lists their categories", async () => {
    const { wrapper, toggle, messages } = await mountCategories(
      [
        { name: "Sailors", color: "blue", hidden: false },
        { name: "sailors", color: "red", hidden: true },
        { name: "", color: "red", hidden: false }
      ],
      { i18nPrefix: "entity.character.category.form", i18nValues: { world: "Léïm", max: 10 } }
    )
    await toggle(0)
    expect(wrapper.text()).toContain("Each character of Léïm can have up to 10 categories.")
    expect(wrapper.text()).toContain("Visitors see neither the category nor its characters.")
    expect(messages()).toEqual(["Error: sailors has the same name as another category."])
    expect(wrapper.html()).not.toContain("entity.character")
  })

  it("has the same texts for characters as for events, in both languages", () => {
    interface Labels {
      form: object
    }
    interface LocaleTexts {
      entity: { category: Labels; character: { category: Labels } }
    }
    const messages = useNuxtApp().$i18n.messages.value as unknown as Record<string, LocaleTexts>
    for (const locale of ["en", "fr"]) {
      const { category, character } = messages[locale]!.entity
      const keys = (form: object) =>
        Object.entries(form).flatMap(([key, value]) =>
          key === "issues" ? Object.keys(value).map((code) => `issues.${code}`) : [key]
        )
      expect(keys(character.category.form).toSorted()).toEqual(keys(category.form).toSorted())
    }
  })

  it("renames, hides and deletes categories", async () => {
    const { wrapper, state, toggle } = await mountCategories(formCategories())
    const names = () => wrapper.findAll<HTMLInputElement>('[data-testid="category-name"]')
    expect(names().map((input) => input.element.value)).toEqual(["Décès", "Naissance"])
    expect(wrapper.findAll('[data-testid="category-hidden-mark"]')).toHaveLength(1)

    await names()[0]!.setValue("Décès royaux")
    expect(state.categories[0]!.name).toBe("Décès royaux")

    await toggle(0)
    await wrapper.find('[data-testid="category-hidden"]').trigger("click")
    await flushPromises()
    expect(state.categories[0]!.hidden).toBe(true)
    expect(wrapper.findAll('[data-testid="category-hidden-mark"]')).toHaveLength(2)

    await wrapper.findAll('[data-testid="category-delete"]')[1]!.trigger("click")
    await flushPromises()
    expect(state.categories.map((category) => category.id)).toEqual([2])
  })

  it("flags blank names and names used twice", async () => {
    const { wrapper, messages } = await mountCategories(formCategories())
    const names = () => wrapper.findAll<HTMLInputElement>('[data-testid="category-name"]')

    await names()[1]!.setValue(" décès")
    expect(messages()).toEqual(["Error: décès has the same name as another category."])
    expect(names()[1]!.attributes("aria-invalid")).toBe("true")
    expect(names()[0]!.attributes("aria-invalid")).toBeUndefined()
    // The wrong name points to the messages under the list
    const messagesId = names()[1]!.attributes("aria-describedby")
    expect(wrapper.get(`[id="${messagesId}"]`).text()).toContain("décès has the same name")

    await names()[1]!.setValue("  ")
    expect(messages()).toEqual([])
    expect(wrapper.find('[data-testid="categories-invalid-fields"]').text()).toBe(
      "Error: Each category needs a name of 64 characters at most."
    )
  })

  it("stops adding at 50 categories", async () => {
    const full = Array.from({ length: CATEGORY_MAX }, (_, i) => ({
      name: `C${i}`,
      color: "red" as const,
      hidden: false
    }))
    const { wrapper } = await mountCategories(full)

    await wrapper.find('[data-testid="new-category-name"]').setValue("One more")
    expect(wrapper.find<HTMLButtonElement>('[data-testid="add-category"]').element.disabled).toBe(
      true
    )
    expect(wrapper.find('[data-testid="category-list-full"]').text()).toBe(
      "A calendar has at most 50 categories."
    )
  })
})
