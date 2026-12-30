import { describe, expect, it } from "vitest"

describe("useListSelection", () => {
  const items = [{ id: 1 }, { id: 2 }, { id: 3 }]

  it("chooses items one by one, or all of them", () => {
    const { isSelected, select, setAllSelected, selectedItems, allSelected } = useListSelection(
      ref(items)
    )
    expect(allSelected.value).toBe(false)

    select(items[1]!, true)
    expect(isSelected(items[1]!)).toBe(true)
    expect(selectedItems.value).toEqual([{ id: 2 }])
    expect(allSelected.value).toBe("indeterminate")

    setAllSelected(true)
    expect(allSelected.value).toBe(true)
    select(items[0]!, false)
    expect(selectedItems.value).toEqual([{ id: 2 }, { id: 3 }])
    setAllSelected(false)
    expect(selectedItems.value).toEqual([])
  })

  it("counts only what is listed, and never what has no id", () => {
    const listed = ref<{ id?: number }[]>([...items, {}])
    const { select, selectedItems, setAllSelected, allSelected } = useListSelection(listed)
    select({}, true)
    expect(selectedItems.value).toEqual([])

    setAllSelected(true)
    expect(selectedItems.value).toHaveLength(3)
    listed.value = [{ id: 2 }]
    expect(selectedItems.value).toEqual([{ id: 2 }])
    expect(allSelected.value).toBe(true)
    listed.value = []
    expect(allSelected.value).toBe(false)
  })
})
