import { describe, expect, it } from "vitest"
import type { Category } from "@@/models/Category"
import {
  categoriesAfter,
  categoryCounts,
  categoryShare,
  toggleCategory,
  type FormCategoryChanges
} from "~/utils/category/categoryChanges"

const form = (changes: Partial<FormCategoryChanges> = {}): FormCategoryChanges => ({
  categories: new Map(),
  ...changes
})
const category = (id: number): Category => ({ id, name: `group ${id}` })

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

  it("gives what each character has once saved, and keeps a secret one secret", () => {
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
  })
})
