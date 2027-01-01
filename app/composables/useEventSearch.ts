import type { EventSearchPage, RelationshipTarget } from "@@/models/Relationships"

const SEARCH_DELAY = 250

export function useEventSearch(worldId: MaybeRefOrGetter<number | undefined>) {
  const query = ref("")
  const events = shallowRef<RelationshipTarget[]>()
  const hasMore = ref(false)
  const hasSeveralCalendars = ref(false)
  const hasFailed = ref(false)
  const isLoading = ref(false)
  let pagesRead = 0
  let lastRequest = 0

  async function readNext() {
    const request = ++lastRequest
    const page = pagesRead + 1
    isLoading.value = true
    hasFailed.value = false
    const { data: answer, error } = await tryCatch(
      $fetch<EventSearchPage>(`/api/worlds/${toValue(worldId)}/events`, {
        query: { search: query.value, page }
      })
    )
    if (request !== lastRequest) return

    isLoading.value = false
    if (error) {
      hasFailed.value = true
      if (page === 1) events.value = undefined
      return
    }
    events.value = page === 1 ? answer.data : [...(events.value ?? []), ...answer.data]
    hasMore.value = answer.hasMore
    hasSeveralCalendars.value = answer.hasSeveralCalendars
    pagesRead = page
  }

  const searchSoon = useDebounceFn(readNext, SEARCH_DELAY)
  watch(query, () => {
    lastRequest++
    pagesRead = 0
    isLoading.value = true
    hasFailed.value = false
    void searchSoon()
  })

  async function load() {
    if (!events.value && !isLoading.value) await readNext()
  }

  async function loadMore() {
    if (hasMore.value && !isLoading.value) await readNext()
  }

  return {
    query,
    events,
    hasMore,
    hasSeveralCalendars,
    hasFailed,
    isLoading,
    load,
    loadMore,
    retry: readNext
  }
}
