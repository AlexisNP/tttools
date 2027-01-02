<script lang="ts" setup>
import type { Category, LinkedCategory } from "@@/models/Category"
import {
  categoryCounts,
  categoryShare,
  toggleCategory,
  type CategoryChangeMap
} from "~/utils/category/categoryChanges"

const {
  kind,
  categories,
  linked,
  error = null
} = defineProps<{
  kind: "event" | "character"
  categories: Category[]
  linked: LinkedCategory[][]
  error?: string | null
}>()

const changes = defineModel<CategoryChangeMap>({ required: true })

const labelId = useId()
const hintId = useId()

const counts = computed(() => categoryCounts(linked))
const countOf = ({ id }: Category) => counts.value.get(id) ?? 0
const storedShare = (category: Category) => categoryShare(countOf(category), linked.length)
function shareOf(category: Category) {
  const change = changes.value.get(category.id!)
  return change ? change === "add" : storedShare(category)
}
</script>

<template>
  <div
    class="grid grid-cols-1 gap-2"
    role="group"
    :aria-labelledby="labelId"
    :aria-describedby="hintId"
    data-testid="bulk-categories"
  >
    <span :id="labelId" class="text-sm font-medium">{{ $t("entity.category.namePlural") }}</span>
    <CategoryOptions
      :kind
      :categories
      :checked="shareOf"
      divided
      class="overflow-hidden rounded-md border border-input bg-field"
      @toggle="toggleCategory(changes, $event.id!, storedShare($event))"
    >
      <template #default="{ category }">
        <span
          v-if="shareOf(category) === 'indeterminate'"
          class="shrink-0 text-caption text-muted-foreground"
        >
          {{ $t("entity.category.bulk.part", { count: countOf(category), total: linked.length }) }}
        </span>
      </template>
    </CategoryOptions>
    <p :id="hintId" class="text-caption text-muted-foreground">
      {{ $t("entity.category.bulk.hint") }}
    </p>
    <FieldError v-if="error" role="alert" data-testid="bulk-too-many-categories">
      {{ error }}
    </FieldError>
  </div>
</template>
