import { describe, expect, it } from "vitest"
import {
  isValidFormCharacterChanges,
  toCharacterChanges,
  toFormCharacterChanges,
  type FormCharacterChanges
} from "~/utils/character/characterChangesForm"

const form = (changes: Partial<FormCharacterChanges> = {}) => ({
  ...toFormCharacterChanges(),
  ...changes
})

describe("changes to several characters, as the form holds them", () => {
  it("changes nothing when it opens, which cannot be saved", () => {
    expect(toCharacterChanges(form())).toEqual({})
    expect(isValidFormCharacterChanges(form())).toBe(false)
  })

  it.each([
    [{ category: "3" }, { categoryId: 3 }],
    [{ category: "none" }, { categoryId: null }],
    [{ visibility: "public" }, { hidden: false }],
    [{ visibility: "private" }, { hidden: true }],
    [
      { category: "3", visibility: "private" },
      { categoryId: 3, hidden: true }
    ]
  ] as const)("sends only the fields that change: %o", (changes, sent) => {
    expect(toCharacterChanges(form(changes))).toEqual(sent)
    expect(isValidFormCharacterChanges(form(changes))).toBe(true)
  })
})
