import { describe, expect, it } from "vitest"
import type { Category } from "@@/models/Category"
import { groupByCategory, pageOfGroups } from "~/utils/category/categoryGroups"

const wars: Category = { id: 1, name: "Wars" }
const secrets: Category = { id: 2, name: "secrets", hidden: true }
const empty: Category = { id: 3, name: "Empty" }
interface Item {
  id: number
  categories?: Category[]
}
const items: Item[] = [
  { id: 1, categories: [wars] },
  { id: 2 },
  { id: 3, categories: [secrets] },
  { id: 4, categories: [] },
  { id: 5, categories: [wars] }
]
const categoriesOf = (item: Item) => item.categories ?? []
const groups = groupByCategory(items, [wars, secrets, empty], categoriesOf)

describe("groupByCategory", () => {
  it("puts what has no category first, then each category by name, without the empty ones", () => {
    expect(groups.map(({ key, total, items }) => [key, total, items.map(({ id }) => id)])).toEqual([
      ["none", 2, [2, 4]],
      [2, 1, [3]],
      [1, 2, [1, 5]]
    ])
    expect(groups.map(({ category }) => category)).toEqual([null, secrets, wars])
    expect(groupByCategory([], [wars], categoriesOf)).toEqual([])
  })

  it("puts what has several categories in each of their groups, those given alone", () => {
    const several = [
      { id: 1, categories: [secrets, wars] },
      { id: 2, categories: [] },
      { id: 3, categories: [wars] }
    ]
    const ids = (categories: Category[]) =>
      groupByCategory(several, categories, categoriesOf).map(({ key, total, items }) => [
        key,
        total,
        items.map(({ id }) => id)
      ])
    expect(ids([wars, secrets])).toEqual([
      ["none", 1, [2]],
      [2, 1, [1]],
      [1, 2, [1, 3]]
    ])
    expect(ids([secrets])).toEqual([
      ["none", 1, [2]],
      [2, 1, [1]]
    ])
  })
})

describe("pageOfGroups", () => {
  it("cuts the groups into pages, a group cut in two keeping its total", () => {
    const page = (number: number) =>
      pageOfGroups(groups, number, 2).map(({ key, total, items }) => [
        key,
        total,
        items.map(({ id }) => id)
      ])
    expect(page(1)).toEqual([["none", 2, [2, 4]]])
    expect(page(2)).toEqual([
      [2, 1, [3]],
      [1, 2, [1]]
    ])
    expect(page(3)).toEqual([[1, 2, [5]]])
    expect(page(4)).toEqual([])
  })
})
