import type { MaybeRefOrGetter, Ref } from "vue"
import type { AdminPage } from "@@/models/Moderation"

export function useModerationPaging(
  list: MaybeRefOrGetter<AdminPage<unknown> | undefined>,
  page: Ref<number>
) {
  const lastPage = computed(() => {
    const { total = 0, pageSize = 1 } = toValue(list) ?? {}
    return Math.max(1, Math.ceil(total / pageSize))
  })
  const isPastTheEnd = computed(() => (toValue(list)?.page ?? 1) > lastPage.value)
  const isEmpty = computed(() => !toValue(list)?.items.length && !isPastTheEnd.value)

  function leavePastTheEnd() {
    if (isPastTheEnd.value) page.value = lastPage.value
  }

  onMounted(leavePastTheEnd)
  watch(() => toValue(list), leavePastTheEnd)

  return { isEmpty }
}
