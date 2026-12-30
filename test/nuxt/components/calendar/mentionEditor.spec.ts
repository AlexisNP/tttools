import { afterEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { EditorContent, type Editor } from "@tiptap/vue-3"
import { CalendarInputMentionEditor } from "#components"
import type { CalendarCharacter } from "@@/models/Characters"
import { byTestId, text } from "../../helpers"

const person = (id: number, name: string, extra: Partial<CalendarCharacter> = {}) => ({
  id,
  shortId: `mentioned-${id}`,
  name,
  hidden: false,
  ...extra
})
const people = [
  person(1, "Aldren Voss"),
  person(2, "Maëlle d'Orsenne"),
  person(3, "Aldith", { hidden: true })
]
const mention = (id: number, name: string) =>
  `<span data-character="mentioned-${id}">${name}</span>`

let mounted: { unmount: () => void } | undefined
let editor: Editor
let html: string | null

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
})

async function mount(
  modelValue = "<p></p>",
  load = vi.fn(async () => people),
  nameOf?: (shortId: string) => string | undefined
) {
  html = modelValue
  const wrapper = await mountSuspended(CalendarInputMentionEditor, {
    props: {
      load,
      nameOf,
      modelValue,
      "onUpdate:modelValue": (value: string | null | undefined) => (html = value ?? null)
    },
    attachTo: document.body
  })
  mounted = wrapper
  await vi.waitFor(() => expect(byTestId("editor-mention")).not.toBeNull())
  editor = wrapper.findComponent(EditorContent).props("editor") as Editor
  editor.commands.setTextSelection(editor.state.doc.content.size)
  return load
}

const type = (typed: string) => {
  for (const letter of typed) editor.view.dispatch(editor.state.tr.insertText(letter))
}
const press = (key: string) => {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })
  editor.view.dom.dispatchEvent(event)
  return event
}
const names = () =>
  [...document.querySelectorAll('[role="option"] .font-medium')].map((name) => text(name))
const chosen = () => text(document.querySelector('[aria-selected="true"] .font-medium'))
const listed = (...expected: string[]) => vi.waitFor(() => expect(names()).toEqual(expected))
const closed = () => vi.waitFor(() => expect(byTestId("mention-list")).toBeNull())

describe("linking a character in the editor", () => {
  it("fetches the characters at the first @ only, then filters them", async () => {
    const load = await mount()
    expect(load).not.toHaveBeenCalled()

    type("Then @")
    await listed("Aldith", "Aldren Voss", "Maëlle d'Orsenne")
    type("mael")
    await listed("Maëlle d'Orsenne")
    press("Enter")
    await closed()
    expect(html).toBe(`<p>Then ${mention(2, "Maëlle d'Orsenne")} </p>`)

    type("and @ald")
    await listed("Aldith", "Aldren Voss")
    expect(load).toHaveBeenCalledOnce()
  })

  it("chooses with the arrows, and says which one to screen readers", async () => {
    await mount()
    type("@ald")
    await listed("Aldith", "Aldren Voss")
    const area = editor.view.dom
    const active = () => document.getElementById(area.getAttribute("aria-activedescendant")!)
    expect(text(byTestId("mention-status"))).toBe("2 characters")
    expect(text(active())).toContain("Aldith")
    expect(text(byTestId("mention-list-note"))).toBe(
      "Visitors read the name, without a link to the page."
    )

    expect(press("ArrowDown").defaultPrevented).toBe(true)
    await vi.waitFor(() => expect(chosen()).toBe("Aldren Voss"))
    await vi.waitFor(() => expect(text(active())).toContain("Aldren Voss"))
    expect(byTestId("mention-list-note")).toBeNull()
    press("ArrowDown")
    press("ArrowUp")
    press("Enter")
    expect(html).toContain(mention(1, "Aldren Voss"))
    await vi.waitFor(() => expect(area.hasAttribute("aria-activedescendant")).toBe(false))
  })

  it("marks a character of a private category as private", async () => {
    const category = { id: 4, name: "traitors", hidden: true }
    await mount(
      undefined,
      vi.fn(async () => [person(4, "Hask", { categories: [category] })])
    )
    type("@hask")
    await listed("Hask")
    expect(text(document.querySelector('[role="option"]'))).toContain("Private")
    expect(byTestId("mention-list-note")).not.toBeNull()
  })

  it("chooses with a click", async () => {
    await mount()
    type("@vo")
    await listed("Aldren Voss")
    document.querySelector<HTMLElement>('[role="option"]')!.click()
    expect(html).toBe(`<p>${mention(1, "Aldren Voss")} </p>`)
  })

  it.each(["d'", "d’", "(", "«", "\u00a0"])("opens after %s", async (before) => {
    await mount()
    type(`${before}@vo`)
    await listed("Aldren Voss")
    press("Enter")
    expect(editor.getText()).toBe(`${before}Aldren Voss `)
  })

  it.each(["mira@example", "@ ", "@@vo"])("does not open for %s", async (typed) => {
    const load = await mount()
    type(typed)
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(names()).toEqual([])
    if (typed.startsWith("mira")) expect(load).not.toHaveBeenCalled()
  })

  it("closes with Escape, which the form around never sees, and keeps the text", async () => {
    await mount()
    type("@vo")
    await listed("Aldren Voss")
    const seen = vi.fn()
    window.addEventListener("keydown", seen)
    press("Escape")
    await closed()
    expect(seen).not.toHaveBeenCalled()
    press("Escape")
    expect(seen).toHaveBeenCalledOnce()
    window.removeEventListener("keydown", seen)
    type("s")
    expect(byTestId("mention-list")).toBeNull()
    expect(html).toBe("<p>@vos</p>")
  })

  it("says when no name matches, and closes once a sentence goes on", async () => {
    await mount()
    type("@noon")
    await vi.waitFor(() =>
      expect(text(byTestId("mention-list"))).toBe("No character has this name.")
    )
    type(" bell")
    await closed()
  })

  it("closes when the focus leaves the editor, not when it goes to its toolbar", async () => {
    await mount()
    type("@")
    await listed("Aldith", "Aldren Voss", "Maëlle d'Orsenne")
    const leaveTo = (relatedTarget: Element | null) =>
      editor.view.dom.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget }))
    leaveTo(byTestId("editor-mention"))
    await nextTick()
    expect(byTestId("mention-list")).not.toBeNull()
    leaveTo(document.body)
    await closed()
  })

  it("tries again after a failure, with the button or with Enter", async () => {
    const load = vi.fn(async () => people)
    load.mockRejectedValueOnce(new Error("offline")).mockRejectedValueOnce(new Error("offline"))
    await mount("<p></p>", load)
    type("@vo")
    const failed = () =>
      vi.waitFor(() =>
        expect(text(byTestId("mention-list"))).toContain(
          "Error: the characters could not be loaded."
        )
      )
    await failed()
    document.querySelector<HTMLElement>('[data-testid="mention-list"] button')!.click()
    await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2))
    await failed()
    expect(press("Enter").defaultPrevented).toBe(true)
    await listed("Aldren Voss")
    expect(html).toBe("<p>@vo</p>")
  })
})

describe("the @ button", () => {
  it("writes an @ apart from the word before, and opens the list", async () => {
    await mount("<p>Then</p>")
    editor.commands.setTextSelection(5)
    byTestId("editor-mention")!.click()
    await listed("Aldith", "Aldren Voss", "Maëlle d'Orsenne")
    expect(html).toBe("<p>Then @</p>")

    byTestId("editor-mention")!.click()
    expect(html).toBe("<p>Then @</p>")
  })

  it("keeps the text selected", async () => {
    await mount("<p>Then she left</p>")
    editor.commands.setTextSelection({ from: 1, to: 6 })
    byTestId("editor-mention")!.click()
    expect(html).toBe("<p>Then @she left</p>")
  })
})

describe("a character already linked", () => {
  it("is written back unchanged, and read without an @", async () => {
    const stored = `<p>${mention(1, "Aldren &amp; <b>co</b>").replace(/<\/?b>/g, "")} waits.</p>`
    await mount(stored)
    expect(editor.getHTML()).toBe(stored)
    expect(editor.getText()).toBe("Aldren & co waits.")
  })

  it("shows its current name once renamed, or the stored one when it is not known", async () => {
    const nameOf = (shortId: string) => (shortId === "mentioned-1" ? "Aldren <II>" : undefined)
    await mount(`<p>${mention(1, "Aldren")} and ${mention(2, "Maëlle")}</p>`, undefined, nameOf)
    expect(editor.getText()).toBe("Aldren <II> and Maëlle")
    expect(editor.getHTML()).toBe(
      `<p>${mention(1, "Aldren &lt;II&gt;")} and ${mention(2, "Maëlle")}</p>`
    )
  })

  it("is deleted whole with Backspace", async () => {
    await mount(`<p>To ${mention(1, "Aldren Voss")}</p>`)
    press("Backspace")
    expect(html).toBe("<p>To </p>")
  })

  it("is plain text when its id is not one", async () => {
    await mount('<p><span data-character="x">Aldren</span></p>')
    expect(editor.getHTML()).toBe("<p>Aldren</p>")
  })
})
