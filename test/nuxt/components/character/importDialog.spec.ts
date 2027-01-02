import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import CharacterDialogImport from "~/components/character/dialog/Import.vue"
import type { Character } from "@@/models/Characters"
import { useToast } from "~/components/ui/toast"
import type { CharacterImportResult } from "~/composables/useCharacterImport"
import { calendar, GM_ID } from "../../fixtures"
import { byTestId, text } from "../../helpers"

const { importCharacters, isImporting, portraits } = await vi.hoisted(async () => {
  const { ref } = await import("vue")
  return {
    importCharacters: vi.fn(),
    isImporting: ref(false),
    portraits: ref<{ done: number; total: number } | null>(null)
  }
})
mockNuxtImport("useCharacterImport", () => () => ({ isImporting, portraits, importCharacters }))

const world = { id: 7, name: "Léïm", gmId: GM_ID, state: "published" as const }
const present = (id: number, name: string): Character => ({
  id,
  shortId: `c${id}`,
  name,
  hidden: false
})
const day = (month = 0, year = 3) => ({ day: 1, month, year })

const cast = (change: object = {}) => ({
  format: "leim-tools/characters",
  version: 1,
  calendars: [
    { name: "Test calendar", months: ["Primo", "Secundo", "Tertio"] },
    { name: "Mage count", months: ["Un"] }
  ],
  categories: [
    { name: "Sailors", hidden: false },
    { name: "Spies", hidden: true }
  ],
  characters: [
    { name: "Mira", hidden: false, calendar: 0, birth: day(), categories: [{ category: 0 }] },
    { name: "Joss", hidden: true, calendar: 1, birth: day() },
    { name: "Hask", hidden: false, categories: [{ category: 1 }] }
  ],
  ...change
})
const asFile = (content: unknown, name = "cast.json") => new File([JSON.stringify(content)], name)

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined
async function mountDialog(props: object = {}) {
  mounted = await mountSuspended(CharacterDialogImport, {
    props: {
      open: true,
      world,
      characters: [],
      calendars: [calendar()],
      categories: [{ id: 1, name: "sailors", hidden: false }],
      ...props
    },
    attachTo: document.body
  })
  await vi.waitFor(() => expect(byTestId("characters-import")).not.toBeNull())
}
async function click(id: string) {
  byTestId(id)!.click()
  await flushPromises()
}
async function pick(file: File) {
  const input = byTestId<HTMLInputElement>("characters-import-file-input")!
  Object.defineProperty(input, "files", { value: [file], configurable: true })
  input.dispatchEvent(new Event("change"))
  await vi.waitFor(() =>
    expect(
      byTestId("characters-import-submit") ?? byTestId("characters-import-error")
    ).not.toBeNull()
  )
}
const facts = () =>
  [...byTestId("characters-import-facts")!.querySelectorAll("li")].map((fact) => text(fact))
const submit = () => byTestId<HTMLButtonElement>("characters-import-submit")!
const problem = () => text(byTestId("characters-import-error"))
const toasts = () =>
  useToast()
    .toasts.value.filter(({ open }) => open)
    .map(({ title, description, variant }) => ({ title, description, variant }))
const refused = (path: string, code: string, statusCode = 401) => ({
  data: { statusCode, data: { errors: [{ path: [path], code, message: "" }] } }
})
async function pressEscape() {
  document
    .querySelector('[role="dialog"]')!
    .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  await flushPromises()
}

beforeEach(() => {
  importCharacters
    .mockReset()
    .mockResolvedValue({ created: 3, failedPortraits: 0, isBanned: false })
  isImporting.value = false
  portraits.value = null
  useToast().dismiss()
})
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
})

describe("the dialog that imports characters", () => {
  it("says what the file will do before doing it", async () => {
    await mountDialog()
    await pick(asFile(cast()))

    expect(facts()).toEqual([
      "3 characters",
      "1 public and 2 private. Visitors will see the public ones at once.",
      "1 category to create: Spies",
      'Dates placed on "Test calendar"'
    ])
    expect(text(byTestId("characters-import-years"))).toBe(
      '1 character will keep only the year of their dates. This world does not have the calendar "Mage count".'
    )
    expect(byTestId("characters-import-skip")).toBeNull()
    expect(text(submit())).toBe("Import 3 characters")
    expect(importCharacters).not.toHaveBeenCalled()
  })

  it("says so when only the days are missing from the world's calendar", async () => {
    await mountDialog()
    const characters = [{ name: "Mira", hidden: false, calendar: 0, birth: { ...day(), day: 31 } }]
    await pick(asFile(cast({ characters })))
    expect(text(byTestId("characters-import-years"))).toBe(
      "1 character will keep only the year of their dates. This world's calendar does not have these days."
    )
    expect(facts()).toEqual(["1 character", "Public. Visitors will see this character at once."])
  })

  it("imports everyone as private with the switch", async () => {
    await mountDialog()
    await pick(asFile(cast()))
    await click("characters-import-private")
    expect(facts()[1]).toBe("All private.")

    await click("characters-import-submit")
    const [worldId, plan] = importCharacters.mock.calls[0]!
    expect(worldId).toBe(7)
    expect(plan.body.characters.map(({ hidden }: Character) => hidden)).toEqual([true, true, true])
  })

  it("does not promise visitors of a world they cannot open", async () => {
    await mountDialog({ world: { ...world, state: "draft" } })
    await pick(asFile(cast()))
    expect(facts()[1]).toBe("1 public and 2 private.")
  })

  it("leaves out those already here, unless asked not to", async () => {
    await mountDialog({ characters: [present(1, "mira"), present(2, "Joss")] })
    await pick(asFile(cast()))
    expect(facts()[0]).toBe("1 character")
    expect(text(document.querySelector('label[for="characters-import-skip"]'))).toBe(
      "Do not import the 2 already here A character in this world already has the same name."
    )

    await click("characters-import-skip")
    expect(facts()[0]).toBe("3 characters")
    await click("characters-import-submit")
    expect(importCharacters.mock.calls[0]![1].body.characters).toHaveLength(3)
  })

  it("has nothing to import when they are all here", async () => {
    await mountDialog({ characters: ["Mira", "Joss", "Hask"].map((name, id) => present(id, name)) })
    await pick(asFile(cast()))
    expect(text(byTestId("characters-import-nothing"))).toBe(
      "All the characters in this file are already here."
    )
    expect(byTestId("characters-import-facts")).toBeNull()
    expect([submit().disabled, text(submit())]).toEqual([true, "Import"])

    await click("characters-import-skip")
    expect(submit().disabled).toBe(false)
  })

  it("stops when the world has no room", async () => {
    const characters = Array.from({ length: 1998 }, (_, id) => present(id, `Guard ${id}`))
    await mountDialog({ characters })
    await pick(asFile(cast()))
    expect(text(byTestId("characters-import-full"))).toBe(
      "Error: A world has at most 2000 characters."
    )
    expect(submit().disabled).toBe(true)
  })

  it("explains a file it refuses, then takes another", async () => {
    await mountDialog()
    await pick(asFile({ format: "leim-tools/calendar" }))
    expect(problem()).toBe("Error: This file holds a calendar. Import it from the page of a world.")

    const long = { title: "Story", content: `<p>${"x".repeat(20_000)}</p>`, hidden: false }
    await pick(asFile(cast({ characters: [{ name: "Mira", hidden: false, sections: [long] }] })))
    await vi.waitFor(() =>
      expect(problem()).toBe(
        'Error: Character 1, "Mira", has a problem: its section 1 is too long. No character was imported.'
      )
    )

    await pick(asFile(cast({ characters: [{ name: "", hidden: 4 }] })))
    await vi.waitFor(() =>
      expect(problem()).toBe(
        "Error: Character 1 has a problem: its name. And 1 other problem. No character was imported."
      )
    )

    await pick(asFile(cast()))
    await vi.waitFor(() => expect(byTestId("characters-import-facts")).not.toBeNull())
    expect(problem()).toBe("")
  })

  it("goes back to the choice of the file, switches included", async () => {
    await mountDialog()
    await pick(asFile(cast()))
    await click("characters-import-private")
    await click("characters-import-change")
    expect(byTestId("characters-import-file")).not.toBeNull()
    await pick(asFile(cast()))
    expect(byTestId("characters-import-private")!.getAttribute("aria-checked")).toBe("false")
  })

  it("cannot be closed while it works, and shows how far it is", async () => {
    let finish!: (result: CharacterImportResult) => void
    importCharacters.mockImplementation(() => {
      isImporting.value = true
      return new Promise((resolve) => (finish = resolve))
    })
    await mountDialog()
    await pick(asFile(cast()))
    await click("characters-import-submit")
    expect(text(byTestId("characters-import-progress"))).toBe("Creating the 3 characters…")

    portraits.value = { done: 1, total: 4 }
    await flushPromises()
    expect(text(byTestId("characters-import-progress"))).toBe(
      "Sending portraits, 1 of 4The 3 characters are created. Keep this page open until the portraits are sent."
    )
    const bar = document.querySelector('[role="progressbar"]')!
    expect(bar.getAttribute("aria-valuenow")).toBe("25")
    expect(submit()).toBeNull()

    await pressEscape()
    ;[...document.querySelectorAll<HTMLElement>('[role="dialog"] > button')].at(-1)!.click()
    await flushPromises()
    expect(mounted!.emitted("close")).toBeUndefined()

    isImporting.value = false
    finish({ created: 3, failedPortraits: 0, isBanned: false })
    await flushPromises()
    expect(mounted!.emitted("imported")).toHaveLength(1)
    expect(toasts()).toEqual([
      { title: "3 characters imported", description: undefined, variant: "success" }
    ])
  })

  it("closes with Escape before anything has started", async () => {
    await mountDialog()
    await pick(asFile(cast()))
    await pressEscape()
    expect(mounted!.emitted("close")).toHaveLength(1)
  })

  it("warns of the portraits that failed", async () => {
    importCharacters.mockResolvedValue({ created: 3, failedPortraits: 2, isBanned: false })
    await mountDialog()
    await pick(asFile(cast()))
    await click("characters-import-submit")
    expect(toasts()).toEqual([
      {
        title: "3 characters imported",
        description: "2 portraits could not be added. You can add them from each character's page.",
        variant: "warning"
      }
    ])
  })

  it("adds nothing to the message about a ban that came in the middle", async () => {
    importCharacters.mockResolvedValue({ created: 3, failedPortraits: 2, isBanned: true })
    await mountDialog()
    await pick(asFile(cast()))
    await click("characters-import-submit")
    expect(toasts()).toEqual([])
    expect(mounted!.emitted("imported")).toHaveLength(1)
  })

  it("keeps the file when the import fails, and reads the world again", async () => {
    await mountDialog()
    await pick(asFile(cast()))
    for (const [error, message] of [
      [new Error("offline"), "The characters could not be imported. Try again."],
      [refused("categories", "too_many_rows"), "A world has at most 50 character categories."],
      [
        refused("characters", "unknown_target"),
        "This world has changed in the meantime. Check the numbers above, then try again."
      ]
    ] as const) {
      importCharacters.mockRejectedValueOnce(error)
      await click("characters-import-submit")
      expect(problem()).toBe(`Error: ${message}`)
      expect(facts()[0]).toBe("3 characters")
    }
    expect(mounted!.emitted("reload")).toHaveLength(3)
    expect(mounted!.emitted("imported")).toBeUndefined()
    expect(submit().disabled).toBe(false)
  })

  it("tells a banned account, without another error", async () => {
    importCharacters.mockRejectedValue(refused("", "account_banned", 403))
    await mountDialog()
    await pick(asFile(cast()))
    await click("characters-import-submit")
    expect(toasts()).toHaveLength(1)
    expect(problem()).toBe("")
  })

  it("waits for what the world holds, and offers to read it again", async () => {
    await mountDialog({ categories: undefined })
    expect(byTestId("characters-import-file")).toBeNull()
    expect(byTestId("characters-import-load-error")).toBeNull()

    await mounted!.setProps({ hasFailed: true })
    expect(text(byTestId("characters-import-load-error"))).toBe(
      "Error: This world's characters could not be loaded."
    )
    await mounted!.setProps({ hasFailed: false, categories: [] })
    expect(byTestId("characters-import-file")).not.toBeNull()
  })
})
