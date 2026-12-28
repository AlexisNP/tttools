import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createError, readBody } from "h3"
import type { CharacterSection } from "@@/models/Characters"

const saves = vi.fn()
let failure: { statusCode: number; data?: object } | null = null
for (const [path, method, id] of [
  ["/api/characters/7/sections", "POST", 9],
  ["/api/characters/sections/1", "PATCH", 1]
] as const) {
  registerEndpoint(path, {
    method,
    handler: async (event) => {
      const body = await readBody(event)
      saves(method, body)
      if (failure) throw createError(failure)
      return { id, ...body }
    }
  })
}

const story: CharacterSection = { id: 1, title: "Story", content: "", hidden: false }
const secrets: CharacterSection = { id: 2, title: "Secrets", content: "", hidden: true }

let unmount: () => void
async function mountEditing() {
  const sections = ref([story, secrets])
  const isBusy = ref(false)
  const onUnsaved = vi.fn()
  let editing!: ReturnType<typeof useSectionEditing>
  const page = await mountSuspended({
    setup() {
      editing = useSectionEditing(sections, { characterId: 7, isBusy, onUnsaved })
    },
    render: () => null
  })
  unmount = () => page.unmount()
  return { sections, isBusy, onUnsaved, ...editing }
}

describe("useSectionEditing", () => {
  beforeEach(() => {
    saves.mockClear()
    failure = null
  })
  afterEach(() => unmount())

  it("edits a copy, and leaves the section alone until it is saved", async () => {
    const { sections, open, draft, isDirty, save, editedId } = await mountEditing()
    open(1, story)
    expect(isDirty.value).toBe(false)
    draft.value!.title = "Her story"
    expect(isDirty.value).toBe(true)
    expect(sections.value[0]!.title).toBe("Story")

    expect(await save()).toMatchObject({ id: 1, title: "Her story" })
    expect(sections.value.map(({ title }) => title)).toEqual(["Her story", "Secrets"])
    expect([editedId.value, draft.value, isDirty.value]).toEqual([null, null, false])
  })

  it("keeps the open section when another is asked for over unsaved changes", async () => {
    const { open, draft, error, editedId, onUnsaved } = await mountEditing()
    open(1, story)
    draft.value!.title = "Her story"
    await nextTick()
    open(2, secrets)
    expect(onUnsaved).toHaveBeenCalledOnce()
    expect(editedId.value).toBe(1)
    expect(error.value).toContain("another section")

    draft.value!.title = "Story"
    await nextTick()
    expect(error.value).toBeUndefined()
    open(2, secrets)
    expect(editedId.value).toBe(2)
  })

  it("says the character is full when the API refuses one more section", async () => {
    failure = {
      statusCode: 401,
      data: { errors: [{ path: [], code: "too_many_rows", message: "" }] }
    }
    const { sections, open, draft, error, isBusy, save } = await mountEditing()
    open("new", { title: "Relations", content: "", hidden: false })
    expect(await save()).toBeUndefined()
    expect(error.value).toBe("A character has 20 sections at most.")
    expect(draft.value?.title).toBe("Relations")
    expect(sections.value).toHaveLength(2)
    expect(isBusy.value).toBe(false)
  })

  it("does one thing at a time", async () => {
    const { open, editedId, isBusy, save } = await mountEditing()
    open("new", { title: "Relations", content: "", hidden: false })
    const first = save()
    expect(isBusy.value).toBe(true)
    expect(await save()).toBeUndefined()
    open(1, story)
    expect(editedId.value).toBe("new")
    await first
    expect(saves).toHaveBeenCalledExactlyOnceWith("POST", {
      title: "Relations",
      content: "",
      hidden: false
    })
  })
})
