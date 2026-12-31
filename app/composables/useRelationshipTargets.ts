import type { Category } from "@@/models/Category"
import type { Character } from "@@/models/Characters"
import type { RelationshipTarget } from "@@/models/Relationships"
import { toRelationshipTargets } from "~/utils/character/relationshipForm"

export function useRelationshipTargets(worldId: MaybeRefOrGetter<number | undefined>) {
  const { locale } = useI18n()

  const targets = shallowRef<RelationshipTarget[]>()
  const hasFailed = ref(false)
  let isLoading = false

  async function load() {
    if (isLoading || targets.value) return
    isLoading = true
    hasFailed.value = false
    const id = toValue(worldId)
    const { data, error } = await tryCatch(
      Promise.all([
        $fetch<{ data: Character[] }>("/api/characters/query", { query: { worldId: id } }),
        $fetch<{ data: Category[] }>(`/api/worlds/${id}/character-categories`)
      ])
    )
    isLoading = false
    if (error) {
      hasFailed.value = true
      return
    }
    const [characters, categories] = data
    targets.value = toRelationshipTargets(characters.data, categories.data, locale.value)
  }

  return { targets, hasFailed, load }
}
