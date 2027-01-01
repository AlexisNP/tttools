import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import CharacterDialogExport from "~/components/character/dialog/Export.vue"
import type { Character } from "@@/models/Characters"
import { useToast } from "~/components/ui/toast"
import { GM_ID } from "../../fixtures"
import { byTestId, text } from "../../helpers"

const { exportCharacters } = vi.hoisted(() => ({ exportCharacters: vi.fn() }))
mockNuxtImport("useCharacterExport", () => () => ({ exporting: ref(null), exportCharacters }))

const character = (id: number, extra: Partial<Character> = {}): Character => ({
  id,
  shortId: `c${id}`,
  name: `Guard ${id}`,
  hidden: false,
  ...extra
})
const world = { id: 7, name: "Léïm", gmId: GM_ID }

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined

async function mountDialog(characters: Character[], isWhole = false) {
  mounted = await mountSuspended(CharacterDialogExport, {
    props: { open: true, characters, world, isWhole },
    attachTo: document.body
  })
  await vi.waitFor(() => expect(byTestId("characters-export")).not.toBeNull())
}
const button = (format: "zip" | "json") =>
  byTestId<HTMLButtonElement>(`characters-export-${format}`)!
async function click(element: HTMLElement) {
  element.click()
  await flushPromises()
}
const toasts = () =>
  useToast()
    .toasts.value.filter(({ open }) => open)
    .map(({ title, description, variant }) => ({ title, description, variant }))

beforeEach(() => {
  exportCharacters.mockReset().mockResolvedValue({ skipped: [], isTooLarge: false })
  useToast().dismiss()
})
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ""
})

describe("the dialog that exports characters", () => {
  it("exports everything with the portraits, then closes without a word", async () => {
    await mountDialog([character(1), character(2, { hidden: true })])
    expect(text(document.querySelector('[role="dialog"] h2'))).toBe("Export 2 characters")
    expect(text(byTestId("characters-export-left-out"))).toBe(
      "Relationships with characters that are not in the file are not exported."
    )

    await click(button("zip"))
    expect(exportCharacters).toHaveBeenCalledExactlyOnceWith(world, [1, 2], {
      format: "zip",
      withPrivate: true
    })
    expect(mounted!.emitted("close")).toHaveLength(1)
    expect(toasts()).toEqual([])
  })

  it("exports a copy without private content as text", async () => {
    await mountDialog([character(1), character(2, { hidden: true })], true)
    expect(byTestId("characters-export-left-out")).toBeNull()

    await click(byTestId("characters-export-without-private")!)
    await click(button("json"))
    expect(exportCharacters).toHaveBeenCalledExactlyOnceWith(world, [1, 2], {
      format: "json",
      withPrivate: false
    })
  })

  it("says that relationships with events stay out, only when there are some", async () => {
    const note = () => text(byTestId("characters-export-left-out"))
    const towards = (type: "category" | "event") => [
      {
        id: 1,
        name: "witness",
        hidden: false,
        target: { type, id: 9, name: "War", isPrivate: false }
      }
    ]

    await mountDialog([character(1), character(2, { hasEventRelationships: true })], true)
    expect(note()).toBe("Relationships with events are not exported.")

    await mounted!.setProps({ characters: [character(1, { hasEventRelationships: false })] })
    expect(byTestId("characters-export-left-out")).toBeNull()

    await mounted!.setProps({
      characters: [character(1, { relationships: towards("event") })],
      isWhole: false
    })
    expect(note()).toBe(
      "Relationships with events, or with characters that are not in the file, are not exported."
    )

    await mounted!.setProps({ characters: [character(1, { relationships: towards("category") })] })
    expect(note()).toBe("Relationships with characters that are not in the file are not exported.")
  })

  it("has nothing to export when visitors see none of them", async () => {
    await mountDialog([
      character(1, { hidden: true }),
      character(2, { categories: [{ id: 3, name: "Traitors", hidden: true }] }),
      character(3, { moderation: { hiddenAt: "2026-12-30T00:00:00Z" } })
    ])
    expect(byTestId("characters-export-nothing")).toBeNull()

    await click(byTestId("characters-export-without-private")!)
    expect(text(byTestId("characters-export-nothing"))).toBe(
      "All these characters are private. There is nothing to export."
    )
    expect([button("zip").disabled, button("json").disabled]).toEqual([true, true])

    await click(byTestId("characters-export-without-private")!)
    expect(button("zip").disabled).toBe(false)
  })

  it("forgets the switch once closed", async () => {
    await mountDialog([character(1)])
    await click(byTestId("characters-export-without-private")!)
    await mounted!.setProps({ open: false })
    await mounted!.setProps({ open: true })
    await vi.waitFor(() =>
      expect(byTestId("characters-export-without-private")?.getAttribute("aria-checked")).toBe(
        "false"
      )
    )
  })

  it("warns of a file too large and of portraits left out", async () => {
    exportCharacters.mockResolvedValue({ skipped: ["Guard 1", "Guard 2"], isTooLarge: true })
    await mountDialog([character(1), character(2)])
    await click(button("zip"))

    expect(toasts()).toEqual([
      {
        title: "File saved.",
        description:
          "This file is too large to import. To import your characters, export them in several parts. 2 portraits could not be read and are not in the file.",
        variant: "warning"
      }
    ])
    expect(mounted!.emitted("close")).toHaveLength(1)
  })

  it("stays open when the file cannot be made", async () => {
    exportCharacters.mockRejectedValue(new Error("no"))
    await mountDialog([character(1)])
    await click(button("json"))

    expect(toasts()).toMatchObject([
      { title: "The file could not be made. Try again.", variant: "destructive" }
    ])
    expect(mounted!.emitted("close")).toBeUndefined()
  })
})
