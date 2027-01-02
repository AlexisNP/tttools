import { describe, expect, it } from "vitest"
import type { Category } from "@@/models/Category"
import { categoriesAfter, type CategoryChangeMap } from "~/utils/category/categoryChanges"
import {
  hasTooManyCategories,
  isValidFormCharacterChanges,
  toCharacterChanges,
  toFormCharacterChanges,
  type FormCharacterChanges
} from "~/utils/character/characterChangesForm"

const form = (changes: Partial<FormCharacterChanges> = {}) => ({
  ...toFormCharacterChanges(),
  ...changes
})
const category = (id: number): Category => ({ id, name: `group ${id}` })

describe("changes to several characters, as the form holds them", () => {
  it("changes nothing when it opens, which cannot be saved", () => {
    expect(toCharacterChanges(form())).toEqual({})
    expect(isValidFormCharacterChanges(form())).toBe(false)
  })

  it.each<[Partial<FormCharacterChanges>, object]>([
    [{ categories: new Map([[3, "add"]]) }, { addCategoryIds: [3] }],
    [{ categories: new Map([[3, "remove"]]) }, { removeCategoryIds: [3] }],
    [{ visibility: "public" }, { hidden: false }],
    [
      {
        categories: new Map([
          [3, "add"],
          [4, "remove"],
          [5, "add"]
        ]),
        visibility: "private"
      },
      { addCategoryIds: [3, 5], removeCategoryIds: [4], hidden: true }
    ]
  ])("sends only the fields that change: %o", (changes, sent) => {
    expect(toCharacterChanges(form(changes))).toEqual(sent)
    expect(isValidFormCharacterChanges(form(changes))).toBe(true)
  })
})

describe("hasTooManyCategories", () => {
  it("says when a character would have more than 10 once saved", () => {
    const known = Array.from({ length: 11 }, (_, index) => category(index + 1))
    const full = known.slice(1)
    expect(hasTooManyCategories(categoriesAfter(new Map(), full, known))).toBe(false)
    const oneMore: CategoryChangeMap = new Map([[1, "add"]])
    expect(hasTooManyCategories(categoriesAfter(oneMore, full, known))).toBe(true)
  })
})
