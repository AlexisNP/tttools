import { afterEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { EditorContent, type Editor } from "@tiptap/vue-3"
import { InputEditor } from "#components"
import { byTestId, text } from "../../helpers"

let mounted: { unmount: () => void } | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
})

/** The editor with some text, once its toolbar is drawn (the editor is created on mount) */
async function mountEditor() {
  mounted = await mountSuspended(InputEditor, {
    props: { modelValue: "<p>Some text</p>" },
    attachTo: document.body
  })
  await vi.waitFor(() => expect(document.querySelector("button")).not.toBeNull())
}

/** A toolbar button by its accessible name */
const button = (name: string) =>
  document.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!

const toggles = [
  "Heading 2",
  "Heading 3",
  "Heading 4",
  "Bold",
  "Italic",
  "Strikethrough",
  "Bullet list",
  "Numbered list",
  "Quote"
]
const actions = ["Remove formatting", "Undo", "Redo"]

describe("editor toolbar", () => {
  // Icon-only buttons: their tooltips are not names
  it("names every button for screen readers", async () => {
    await mountEditor()

    expect(
      [...document.querySelectorAll("button")].map((b) => b.getAttribute("aria-label"))
    ).toEqual([...toggles, ...actions])
  })

  it("has no button that Enter in a form's field would press", async () => {
    await mountEditor()

    expect(
      [...document.querySelectorAll("button")].filter(({ type }) => type !== "button")
    ).toEqual([])
  })

  it("says which styles are on, the actions having no such state", async () => {
    await mountEditor()

    expect(toggles.map((name) => button(name).getAttribute("aria-pressed"))).toEqual(
      toggles.map(() => "false")
    )
    expect(actions.map((name) => button(name).hasAttribute("aria-pressed"))).toEqual(
      actions.map(() => false)
    )
  })

  // The heading buttons used to show the bold button's state
  it("shows a heading on only when the text is that heading, not when it is bold", async () => {
    await mountEditor()

    button("Bold").click()
    await vi.waitFor(() => expect(button("Bold").getAttribute("aria-pressed")).toBe("true"))
    for (const name of ["Heading 2", "Heading 3", "Heading 4"]) {
      expect(button(name).getAttribute("aria-pressed")).toBe("false")
    }

    button("Heading 3").click()
    await vi.waitFor(() => expect(button("Heading 3").getAttribute("aria-pressed")).toBe("true"))
    expect(button("Heading 2").getAttribute("aria-pressed")).toBe("false")
    // Pressed buttons print in ink, as every selected state, from `aria-pressed`
    expect(button("Heading 3").classList).toContain("aria-pressed:bg-foreground")
    expect(button("Heading 3").classList).not.toContain("bg-primary")
  })
})

describe("editor for one paragraph, with links", () => {
  let html: string
  let editor: Editor

  async function mountLine(modelValue: string) {
    html = modelValue
    const wrapper = await mountSuspended(InputEditor, {
      props: {
        modelValue,
        links: true,
        singleParagraph: true,
        "onUpdate:modelValue": (value: unknown) => (html = value as string)
      },
      attachTo: document.body
    })
    mounted = wrapper
    await vi.waitFor(() => expect(document.querySelector("button")).not.toBeNull())
    editor = wrapper.findComponent(EditorContent).props("editor") as Editor
  }

  async function openLink() {
    button("Link").click()
    await vi.waitFor(() => expect(byTestId("editor-link-address")).not.toBeNull())
  }

  async function save(address: string) {
    const input = byTestId<HTMLInputElement>("editor-link-address")!
    input.value = address
    input.dispatchEvent(new Event("input"))
    await flushPromises()
    byTestId("editor-link-save")!.closest("form")!.requestSubmit()
    await flushPromises()
  }

  const paste = (pasted: string) => editor.view.pasteHTML(pasted)

  it("has a link button, and no headings or lists", async () => {
    await mountLine("<p>Some text</p>")

    expect(
      [...document.querySelectorAll("button")].map((b) => b.getAttribute("aria-label"))
    ).toEqual(["Bold", "Italic", "Strikethrough", "Link", ...actions])
  })

  it("links the text selected to another site, in a new tab", async () => {
    await mountLine("<p>Read more here</p>")
    editor.commands.setTextSelection({ from: 1, to: 10 })
    await openLink()
    expect(byTestId("editor-link-remove")).toBeNull()

    await save(" https://example.com/news ")

    expect(html).toBe(
      '<p><a target="_blank" rel="noopener noreferrer nofollow" href="https://example.com/news">Read more</a> here</p>'
    )
    await vi.waitFor(() => expect(byTestId("editor-link")).toBeNull())
  })

  it("links to a page of the site in the same tab, also once loaded again", async () => {
    await mountLine('<p>See the <a href="/rules">rules</a></p>')
    editor.commands.insertContentAt(1, "Now: ")

    expect(html).toBe('<p>Now: See the <a href="/rules">rules</a></p>')
  })

  it("writes the address itself when no text is selected", async () => {
    await mountLine("<p></p>")
    editor.commands.insertContent("See ")
    await openLink()
    await save("/rules")
    editor.commands.insertContent(" now")

    expect(html).toBe('<p>See <a href="/rules">/rules</a> now</p>')
  })

  it("changes the whole link the cursor is in", async () => {
    await mountLine('<p>See the <a href="/rules">rules page</a> now</p>')
    editor.commands.setTextSelection(12)
    await vi.waitFor(() => expect(button("Link").getAttribute("aria-pressed")).toBe("true"))
    await openLink()
    expect(byTestId<HTMLInputElement>("editor-link-address")!.value).toBe("/rules")

    await save("/about")

    expect(html).toBe('<p>See the <a href="/about">rules page</a> now</p>')
  })

  it("removes the whole link the cursor is in, and keeps its text", async () => {
    await mountLine('<p>See the <a href="/rules">rules page</a> now</p>')
    editor.commands.setTextSelection(12)
    await openLink()
    byTestId("editor-link-remove")!.click()
    await flushPromises()

    expect(html).toBe("<p>See the rules page now</p>")
  })

  it("refuses an address that is not a link, and says why", async () => {
    await mountLine("<p>Read more</p>")
    editor.commands.selectAll()
    await openLink()
    for (const address of ["", "example.com", "javascript:alert(1)", "//example.com"]) {
      await save(address)
      expect(text(byTestId("editor-link-error"))).toBe(
        "Error: write an address that starts with https:// or /."
      )
    }
    const input = byTestId("editor-link-address")!
    expect(input.getAttribute("aria-invalid")).toBe("true")
    expect(input.getAttribute("aria-describedby")).toBe(byTestId("editor-link-error")!.id)
    expect(html).toBe("<p>Read more</p>")
  })

  it("keeps the text of pasted paragraphs in one, their words apart", async () => {
    await mountLine("<p></p>")
    paste("<h2>New release</h2><p>In two hours</p><ul><li>Save your work</li></ul>")

    expect(html).toBe("<p>New release In two hours Save your work</p>")
  })

  it("keeps the words around a pasted line break apart", async () => {
    await mountLine("<p></p>")
    paste("<p>New release<br>in two hours</p>")

    expect(text(document.querySelector(".tiptap"))).toBe("New release in two hours")
  })

  it("pastes in the middle of the text", async () => {
    await mountLine("<p>New release X soon</p>")
    editor.commands.setTextSelection({ from: 13, to: 14 })
    paste("<p><strong>very</strong></p>")

    expect(html).toBe("<p>New release <strong>very</strong> soon</p>")
  })

  it("drops a pasted link whose address is not allowed", async () => {
    await mountLine("<p></p>")
    paste('<p><a href="javascript:alert(1)">One</a> <a href="/rules">two</a></p>')

    expect(html).toBe('<p>One <a href="/rules">two</a></p>')
  })
})
