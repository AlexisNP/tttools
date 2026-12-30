export function useListSelection<T extends { id?: number }>(listed: Ref<T[]>) {
  const selectedIds = ref(new Set<number>())

  function isSelected({ id }: T): boolean {
    return id !== undefined && selectedIds.value.has(id)
  }

  function select({ id }: T, isChosen: boolean) {
    if (id === undefined) return
    if (isChosen) selectedIds.value.add(id)
    else selectedIds.value.delete(id)
  }

  function setAllSelected(value: boolean | "indeterminate") {
    selectedIds.value = new Set(value ? listed.value.flatMap(({ id }) => id ?? []) : [])
  }

  const selectedItems = computed(() => listed.value.filter(isSelected))
  const allSelected = computed<boolean | "indeterminate">(() => {
    if (!selectedItems.value.length) return false
    return selectedItems.value.length === listed.value.length || "indeterminate"
  })

  return { isSelected, select, setAllSelected, selectedItems, allSelected }
}
