import { afterEach, describe, expect, it, vi } from "vitest"
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { InputEditor } from "#components"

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
