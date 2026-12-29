import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, getMethod, readBody, type H3Event } from "h3"
import { CharacterSections, InputEditor } from "#components"
import type { CharacterSection } from "@@/models/Characters"
import { useToast } from "~/components/ui/toast"
import { allByTestId, byTestId, text } from "../../helpers"

const requests: { route: string; body?: unknown }[] = []
let failure: { statusCode: number; data?: object } | null = null

async function answer(event: H3Event) {
  const route = `${getMethod(event)} ${event.path.replace("/_/", "/")}`
  const body = getMethod(event) === "DELETE" ? undefined : await readBody(event)
  requests.push({ route, body })
  if (failure) throw createError(failure)
  if (route.startsWith("DELETE")) return null
  const id = Number(event.path.match(/sections\/(\d+)/)?.[1] ?? 9)
  return { ...stored().find((section) => section.id === id), id, ...body }
}
registerEndpoint("/api/characters/7/sections", { method: "POST", handler: answer })
registerEndpoint("/api/characters/7/sections/order", { method: "PATCH", handler: answer })
for (const id of [1, 2]) {
  registerEndpoint(`/api/characters/sections/${id}`, { method: "PATCH", handler: answer })
  registerEndpoint(`/api/characters/sections/${id}`, { method: "DELETE", handler: answer })
}

const stored = (): CharacterSection[] => [
  { id: 1, title: "Story", content: "<p>Born at sea.</p>", hidden: false },
  { id: 2, title: "Secrets", content: "", hidden: true }
]

let wrapper: Awaited<ReturnType<typeof mountSections>>
async function mountSections(sections = stored(), readOnly = false) {
  const mounted = await mountSuspended(CharacterSections, {
    props: {
      characterId: 7,
      readOnly,
      modelValue: sections,
      "onUpdate:modelValue": (value: CharacterSection[]) =>
        void mounted.setProps({ modelValue: value }),
      "onUpdate:unsaved": (value: boolean) => void mounted.setProps({ unsaved: value })
    },
    attachTo: document.body
  })
  wrapper = mounted
  return mounted
}

const titles = () =>
  allByTestId("character-section").map((section) => text(section.querySelector("h2")))
const titleField = () => byTestId<HTMLInputElement>("character-section-title")!
async function click(element: HTMLElement | null | undefined) {
  element!.click()
  await flushPromises()
}
async function openForm(element: HTMLElement | null | undefined) {
  await click(element)
  await vi.waitFor(() => expect(titleField()).not.toBeNull())
}
async function type(value: string) {
  titleField().value = value
  titleField().dispatchEvent(new Event("input"))
  await flushPromises()
}
async function save() {
  byTestId("character-section-form")!.dispatchEvent(new Event("submit", { cancelable: true }))
  await settle()
}
const settle = () =>
  vi.waitFor(async () => {
    await flushPromises()
    expect(document.querySelector(".animate-spin")).toBeNull()
  })
async function choose(index: number, item: string) {
  allByTestId("character-section-menu")[index]!.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Enter", bubbles: true })
  )
  await flushPromises()
  await click(byTestId(`character-section-${item}`))
}

beforeEach(() => {
  requests.length = 0
  failure = null
})
afterEach(() => {
  wrapper?.unmount()
  useToast().dismiss()
  document.body.innerHTML = ""
})

describe("character sections", () => {
  it("shows them in order, and says which are private", async () => {
    await mountSections()
    expect(titles()).toEqual(["Story", "Secrets"])
    expect(allByTestId("character-section-private")).toHaveLength(1)
    expect(document.body.textContent).toContain("Born at sea.")
  })

  it("has nothing to edit when it is read only", async () => {
    await mountSections(stored(), true)
    expect(titles()).toEqual(["Story", "Secrets"])
    for (const id of ["edit", "menu", "add"]) {
      expect(byTestId(`character-section-${id}`), id).toBeNull()
    }
    wrapper.unmount()
    await mountSections([], true)
    expect(byTestId("character-sections-empty")).toBeNull()
  })

  it("edits a section in place, then gives the focus to its title", async () => {
    await mountSections()
    await openForm(allByTestId("character-section-edit")[0])
    expect(document.activeElement).toBe(titleField())
    expect(titles()).toEqual(["Secrets"])

    await type("Her story")
    expect(wrapper.props("unsaved")).toBe(true)
    await save()

    expect(requests).toEqual([
      {
        route: "PATCH /api/characters/sections/1",
        body: { title: "Her story", content: "<p>Born at sea.</p>", hidden: false }
      }
    ])
    await vi.waitFor(() => expect(titles()).toEqual(["Her story", "Secrets"]))
    expect(document.activeElement?.id).toBe("section-title-1")
    expect(wrapper.props("unsaved")).toBe(false)
  })

  it("saves what the editor holds", async () => {
    await mountSections()
    await openForm(allByTestId("character-section-edit")[1])
    wrapper.getComponent(InputEditor).vm.$emit("update:modelValue", "<p>A map.</p>")
    await flushPromises()
    await save()
    expect(requests[0]!.body).toEqual({ title: "Secrets", content: "<p>A map.</p>", hidden: true })
  })

  it("refuses to open another section over unsaved changes", async () => {
    await mountSections()
    await openForm(allByTestId("character-section-edit")[0])
    await type("Her story")
    await click(byTestId("character-section-edit"))

    expect(text(byTestId("character-section-error"))).toBe(
      "Error: You are writing in another section. Save it or cancel first."
    )
    expect(titleField().value).toBe("Her story")

    await click(byTestId("character-section-cancel"))
    expect(titles()).toEqual(["Story", "Secrets"])
    expect(document.activeElement?.id).toBe("section-edit-1")
    expect(requests).toEqual([])
  })

  it("opens another section when nothing was changed", async () => {
    await mountSections()
    await openForm(allByTestId("character-section-edit")[0])
    await openForm(byTestId("character-section-edit"))
    expect(titleField().value).toBe("Secrets")
  })

  it("adds a section after the others", async () => {
    await mountSections()
    await openForm(byTestId("character-section-add"))
    expect(byTestId<HTMLButtonElement>("character-section-save")!.disabled).toBe(true)
    await type("Relations")
    await save()
    expect(requests).toEqual([
      {
        route: "POST /api/characters/7/sections",
        body: { title: "Relations", content: "", hidden: false }
      }
    ])
    await vi.waitFor(() => expect(titles()).toEqual(["Story", "Secrets", "Relations"]))
  })

  it("suggests a first section, and starts the secrets private", async () => {
    await mountSections([])
    expect(byTestId("character-sections-empty")).not.toBeNull()
    await openForm(byTestId("character-section-idea-secrets"))
    expect(titleField().value).toBe("Secrets")
    await save()
    expect(requests[0]!.body).toEqual({ title: "Secrets", content: "", hidden: true })
  })

  it("stops at 20 sections", async () => {
    await mountSections(Array.from({ length: 20 }, (_, id) => ({ ...stored()[0]!, id: id + 1 })))
    expect(byTestId("character-section-add")).toBeNull()
    expect(text(byTestId("character-sections-full"))).toBe("A character has 20 sections at most.")
  })

  it("moves a section, and keeps the focus on its menu", async () => {
    await mountSections()
    await choose(0, "down")
    await vi.waitFor(() => expect(titles()).toEqual(["Secrets", "Story"]))
    expect(requests).toEqual([
      { route: "PATCH /api/characters/7/sections/order", body: { ids: [2, 1] } }
    ])
    await vi.waitFor(() => expect(document.activeElement?.id).toBe("section-menu-1"))
  })

  it("makes a section public from its menu", async () => {
    await mountSections()
    await choose(1, "toggle")
    await vi.waitFor(() => expect(allByTestId("character-section-private")).toHaveLength(0))
    expect(requests[0]!.body).toEqual({ hidden: false })
    expect(titles()).toEqual(["Story", "Secrets"])
  })

  it("asks before deleting, then gives the focus to the add button", async () => {
    await mountSections()
    await choose(0, "delete")
    await vi.waitFor(() => expect(byTestId("character-delete-dialog")).not.toBeNull())
    expect(document.body.textContent).toContain('"Story" and its text will be deleted.')
    expect(requests).toEqual([])

    byTestId("character-delete-dialog")!.dispatchEvent(new Event("submit", { cancelable: true }))
    await vi.waitFor(() => expect(titles()).toEqual(["Secrets"]))
    expect(requests).toEqual([{ route: "DELETE /api/characters/sections/1", body: undefined }])
    await vi.waitFor(() => expect(document.activeElement?.id).toBe("section-add"))
  })

  it("keeps what was written when the save fails", async () => {
    failure = { statusCode: 500 }
    await mountSections()
    await openForm(allByTestId("character-section-edit")[0])
    await type("Her story")
    await save()
    await vi.waitFor(() =>
      expect(text(byTestId("character-section-error"))).toBe(
        "Error: The section could not be saved. Try again."
      )
    )
    expect(titleField().value).toBe("Her story")
  })

  it("tells a banned account why nothing is saved", async () => {
    failure = { statusCode: 403, data: { errors: [{ path: [], code: "account_banned" }] } }
    await mountSections()
    await openForm(allByTestId("character-section-edit")[0])
    await type("Her story")
    await save()
    await vi.waitFor(() => expect(useToast().toasts.value).toHaveLength(1))
    expect(byTestId("character-section-error")).toBeNull()
    expect(titleField().value).toBe("Her story")
  })
})
