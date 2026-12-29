import { afterEach, describe, expect, it, vi } from "vitest"
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { EditorContent, type Editor } from "@tiptap/vue-3"
import type { VueWrapper } from "@vue/test-utils"
import { getQuery } from "h3"
import { CalendarFormCreateEvent, CalendarFormUpdateEvent } from "#components"
import type { Calendar } from "@@/models/CalendarConfig"
import type { CalendarCharacter } from "@@/models/Characters"
import { byTestId, text } from "../../helpers"
import { calendar, character, GM_ID } from "../../fixtures"

const { failures } = vi.hoisted(() => ({ failures: { left: 0 } }))
vi.mock("~/components/calendar/input/MentionEditor.vue", async (importOriginal) => {
  const { default: editor } = await importOriginal<{ default: object }>()
  return {
    get default() {
      if (failures.left-- > 0) throw new Error("offline")
      return editor
    }
  }
})

const link = (name: string) => `<span data-character="mentioned-9">${name}</span>`
const world = (count: number): Calendar["world"] => ({
  id: 7,
  name: "Test world",
  gmId: GM_ID,
  state: "published",
  characterNb: [{ count }]
})

let mounted: VueWrapper | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  failures.left = 0
  document.body.innerHTML = ""
})

async function mountForm(
  characterNb: number,
  description?: string,
  mentionedCharacters: CalendarCharacter[] = []
) {
  const store = useCalendar()
  store.setActiveCalendar(calendar({ world: world(characterNb), mentionedCharacters }))
  store.resetSkeleton()
  if (description) store.eventSkeleton = { ...store.baseEvents[0]!, description }
  mounted = description
    ? await mountSuspended(CalendarFormUpdateEvent, { attachTo: document.body })
    : await mountSuspended(CalendarFormCreateEvent, { attachTo: document.body })
  return store
}

const area = () => document.querySelector<HTMLElement>(".tiptap")
const shown = () => vi.waitFor(() => expect(area()).not.toBeNull())
const editor = () => mounted!.findComponent(EditorContent).props("editor") as Editor
const describedBy = () => text(document.getElementById(area()!.getAttribute("aria-describedby")!))
const labelledBy = () => text(document.getElementById(area()!.getAttribute("aria-labelledby")!))

describe("the description of an event", () => {
  it("has no @ button in a world without characters", async () => {
    await mountForm(0)
    await shown()
    expect(byTestId("editor-mention")).toBeNull()
    expect(labelledBy()).toBe("Event description")
    expect(describedBy()).toBe("2400 characters max.")
  })

  it("links a character of the calendar's world, which then has its link and its card", async () => {
    const asked = vi.fn()
    registerEndpoint("/api/characters/query", (event) => {
      asked(getQuery(event))
      return { data: [character(1, "Aldren Voss")] }
    })
    const store = await mountForm(1)
    await vi.waitFor(() => expect(byTestId("editor-mention")).not.toBeNull())
    expect(labelledBy()).toBe("Event description")
    expect(describedBy()).toBe("2400 characters max. Type @ to link a character.")
    expect(asked).not.toHaveBeenCalled()

    byTestId("editor-mention")!.click()
    await vi.waitFor(() => expect(document.querySelector('[role="option"]')).not.toBeNull())
    document.querySelector<HTMLElement>('[role="option"]')!.click()

    expect(asked).toHaveBeenCalledExactlyOnceWith({ worldId: "7" })
    expect(store.eventSkeleton.description).toBe(
      '<p><span data-character="character-1">Aldren Voss</span> </p>'
    )
    expect(store.findMentioned("character-1")?.name).toBe("Aldren Voss")
  })

  it("keeps a link whose character is gone, in a world that has none left", async () => {
    const store = await mountForm(0, `<p>${link("Ilse")}</p>`)
    await vi.waitFor(() => expect(byTestId("editor-mention")).not.toBeNull())
    editor().commands.insertContentAt(editor().state.doc.content.size - 1, " left")
    expect(store.eventSkeleton.description).toBe(`<p>${link("Ilse")} left</p>`)
  })

  it("shows the current name of a renamed character, and changes nothing by itself", async () => {
    const renamed = { ...character(9, "Ilse the Grey"), shortId: "mentioned-9" }
    const store = await mountForm(1, `<p>${link("Ilse")}</p>`, [renamed])
    await shown()
    expect(text(area())).toBe("Ilse the Grey")
    expect(store.eventSkeleton.description).toBe(`<p>${link("Ilse")}</p>`)
  })
})

describe("the @ list that does not load", () => {
  it("leaves the plain editor when nothing is linked", async () => {
    failures.left = 1
    await mountForm(1, "<p>Then she left.</p>")
    await shown()
    expect(byTestId("editor-mention")).toBeNull()
    expect(text(area())).toBe("Then she left.")
    expect(describedBy()).toBe("2400 characters max.")
  })

  it("shows no editor when a character is linked, until it loads", async () => {
    failures.left = 2
    const store = await mountForm(1, `<p>${link("Ilse")}</p>`)
    const failed = () =>
      vi.waitFor(() =>
        expect(text(byTestId("description-loading")?.querySelector("p"))).toBe(
          "Error: the editor could not be loaded. The description stays as it is."
        )
      )
    await failed()
    expect(area()).toBeNull()

    byTestId("description-loading")!.querySelector("button")!.click()
    await vi.waitFor(() => expect(failures.left).toBe(0))
    await failed()
    byTestId("description-loading")!.querySelector("button")!.click()
    await shown()
    expect(text(area())).toBe("Ilse")
    expect(store.eventSkeleton.description).toBe(`<p>${link("Ilse")}</p>`)
  })
})
