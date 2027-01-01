import { describe, expect, it } from "vitest"
import type { Category } from "@@/models/Category"
import {
  categoriesAfter,
  categoryCounts,
  categoryShare,
  hasTooManyCategories,
  isValidFormCharacterChanges,
  toCharacterChanges,
  toFormCharacterChanges,
  toggleCategory,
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

describe("the categories of several characters", () => {
  const characters = [
    { categories: [category(1), category(2)] },
    { categories: [category(1)] },
    { categories: [] },
    {}
  ]

  it("counts who has each one", () => {
    const counts = categoryCounts(characters)
    expect([1, 2, 3].map((id) => counts.get(id))).toEqual([2, 1, undefined])
    expect([0, 1, 3].map((count) => categoryShare(count, 3))).toEqual([
      false,
      "indeterminate",
      true
    ])
  })

  it.each([
    [false, ["add", undefined]],
    [true, ["remove", undefined]],
    ["indeterminate", ["add", "remove", undefined]]
  ] as const)("goes round the changes that mean something, from %s", (stored, expected) => {
    const changes = form()
    const seen = expected.map(() => {
      toggleCategory(changes, 3, stored)
      return changes.categories.get(3)
    })
    expect(seen).toEqual(expected)
  })

  it("gives what each character has once saved, and says when it is too many", () => {
    const known = Array.from({ length: 11 }, (_, index) => category(index + 1))
    const changes = form({
      categories: new Map([
        [2, "remove"],
        [3, "add"]
      ])
    })
    expect(
      characters.map((character) => categoriesAfter(changes, character, known).map(({ id }) => id))
    ).toEqual([[1, 3], [1, 3], [3], [3]])

    const secretly = { categories: [1, 2, 3].map((id) => ({ ...category(id), secret: true })) }
    expect(categoriesAfter(changes, secretly, known)).toEqual([
      { ...category(1), secret: true },
      { ...category(3), secret: true }
    ])

    const full = { categories: known.slice(1) }
    expect(hasTooManyCategories(categoriesAfter(form(), full, known))).toBe(false)
    const oneMore = form({ categories: new Map([[1, "add"]]) })
    expect(hasTooManyCategories(categoriesAfter(oneMore, full, known))).toBe(true)
  })
})
