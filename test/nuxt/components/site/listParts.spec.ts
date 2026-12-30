import { afterEach, describe, expect, it } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { ListCategoryHeader, ListSearchField, ListSelectAll } from "#components"

let unmount = () => {}
afterEach(() => unmount())

describe("ListSearchField", () => {
  it("gives the text typed and takes the focus", async () => {
    const wrapper = await mountSuspended(ListSearchField, {
      props: { modelValue: "", kind: "events", label: "Search events" },
      attachTo: document.body
    })
    unmount = () => wrapper.unmount()

    const field = wrapper.get('[data-testid="events-search"]')
    expect(field.attributes("aria-label")).toBe("Search events")
    await field.setValue("feast")
    expect(wrapper.emitted("update:modelValue")).toEqual([["feast"]])

    wrapper.vm.focus()
    expect(document.activeElement).toBe(field.element)
  })
})

describe("ListSelectAll", () => {
  const props = { kind: "characters", label: "Select all", countText: "12 characters" } as const

  it("selects all, shows the count and takes the focus", async () => {
    const wrapper = await mountSuspended(ListSelectAll, {
      props: { ...props, modelValue: "indeterminate" },
      attachTo: document.body
    })
    unmount = () => wrapper.unmount()

    const checkbox = wrapper.get('[data-testid="characters-select-all"]')
    expect(checkbox.attributes("data-state")).toBe("indeterminate")
    expect(wrapper.get('[data-testid="characters-count"]').text()).toBe("12 characters")
    await checkbox.trigger("click")
    expect(wrapper.emitted("update:modelValue")).toEqual([[true]])

    wrapper.vm.focus()
    expect(document.activeElement).toBe(checkbox.element)
  })

  it("is off when the list is empty", async () => {
    const wrapper = await mountSuspended(ListSelectAll, {
      props: { ...props, modelValue: false, disabled: true }
    })

    const checkbox = wrapper.get('[data-testid="characters-select-all"]')
    expect(checkbox.attributes("disabled")).toBeDefined()
  })
})

describe("ListCategoryHeader", () => {
  const props = { noneText: "No category", countText: "4 events", privateText: "Private category" }

  it("names the category and says when it is private", async () => {
    const wrapper = await mountSuspended(ListCategoryHeader, {
      props: { ...props, category: { id: 1, name: "forgers", color: "violet", hidden: true } }
    })

    expect(wrapper.get("h2").text()).toBe("Forgers")
    expect(wrapper.get("h2").classes()).toContain("element-violet")
    expect(wrapper.text()).toContain("4 events")
    expect(wrapper.text()).toContain("Private category")
  })

  it("has its own name for what has no category", async () => {
    const wrapper = await mountSuspended(ListCategoryHeader, {
      props: { ...props, category: null }
    })

    expect(wrapper.get("h2").text()).toBe("No category")
    expect(wrapper.get("h2").classes()).toContain("element-none")
    expect(wrapper.text()).not.toContain("Private category")
  })
})
