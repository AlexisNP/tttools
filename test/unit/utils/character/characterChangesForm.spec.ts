import { describe, expect, it } from "vitest"
import {
  isValidFormCharacterChanges,
  toCharacterChanges,
  toFormCharacterChanges,
  type FormCharacterChanges
} from "~/utils/character/characterChangesForm"

const known = [3, 4, 5]
const form = (changes: Partial<FormCharacterChanges> = {}) => ({
  ...toFormCharacterChanges(),
  ...changes
})

describe("changes to several characters, as the form holds them", () => {
  it("changes nothing when it opens, which cannot be saved", () => {
    expect(toCharacterChanges(form(), known)).toEqual({})
    expect(isValidFormCharacterChanges(form(), known)).toBe(false)
  })

  it.each([
    [{ category: "3" }, { addCategoryIds: [3], removeCategoryIds: [4, 5] }],
    [{ category: "none" }, { addCategoryIds: [], removeCategoryIds: [3, 4, 5] }],
    [{ visibility: "public" }, { hidden: false }],
    [{ visibility: "private" }, { hidden: true }],
    [
      { category: "3", visibility: "private" },
      { addCategoryIds: [3], removeCategoryIds: [4, 5], hidden: true }
    ]
  ] as const)("sends only the fields that change: %o", (changes, sent) => {
    expect(toCharacterChanges(form(changes), known)).toEqual(sent)
    expect(isValidFormCharacterChanges(form(changes), known)).toBe(true)
  })
})
