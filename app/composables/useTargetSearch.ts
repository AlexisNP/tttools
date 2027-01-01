import type { RelationshipTarget } from "@@/models/Relationships"
import { findTargets } from "~/utils/character/relationshipForm"

const ROWS = 50

export function useTargetSearch(targets: () => RelationshipTarget[] | undefined) {
  const query = ref("")
  const shownNb = ref(ROWS)
  watch(query, () => {
    shownNb.value = ROWS
  })

  const found = computed(() => {
    const all = targets()
    return all && findTargets(all, query.value)
  })
  const rows = computed(() => found.value?.slice(0, shownNb.value))
  const hasMore = computed(() => (found.value?.length ?? 0) > shownNb.value)

  function loadMore() {
    shownNb.value += ROWS
  }

  return { query, rows, hasMore, loadMore }
}
