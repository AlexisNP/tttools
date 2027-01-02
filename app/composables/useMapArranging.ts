import type { MapItem } from "@@/models/RelationshipMaps"

export function useMapArranging(items: Ref<MapItem[]>) {
  const arranging = shallowRef<{ before: MapItem[]; after: MapItem[] }>()
  const canUndo = computed(
    () => !!arranging.value && toRaw(items.value) === toRaw(arranging.value.after)
  )

  function handleArranged(after: MapItem[]) {
    arranging.value = { before: items.value, after }
    items.value = after
  }

  function undo() {
    if (canUndo.value) items.value = arranging.value!.before
    arranging.value = undefined
  }

  return { canUndo, handleArranged, undo }
}
