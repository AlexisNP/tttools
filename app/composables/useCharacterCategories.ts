import type { Category } from "@@/models/Category"

export function useCharacterCategories(worldId: number | string) {
  const { data, error, refresh } = useFetch<{ data: Category[] }>(
    `/api/worlds/${worldId}/character-categories`,
    { key: `character-categories-${worldId}`, lazy: true }
  )

  return {
    categories: computed(() => (error.value ? undefined : data.value?.data)),
    hasFailed: computed(() => !!error.value),
    refresh
  }
}
