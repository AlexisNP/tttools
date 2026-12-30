<script lang="ts" setup generic="T extends string">
import type { HTMLAttributes } from "vue"

const { options, itemTestId } = defineProps<{
  options: readonly { value: T; label: string }[]
  itemTestId: string
  itemClass?: HTMLAttributes["class"]
  size?: "default" | "sm" | "lg"
}>()

const choice = defineModel<T>({ required: true })

function choose(value: unknown) {
  const chosen = options.find((option) => option.value === value)
  if (chosen) choice.value = chosen.value
}
</script>

<template>
  <UiToggleGroup
    type="single"
    variant="outline"
    :size
    :model-value="choice"
    @update:model-value="choose"
  >
    <UiToggleGroupItem
      v-for="option in options"
      :key="option.value"
      :value="option.value"
      :class="itemClass"
      :data-testid="`${itemTestId}-${option.value}`"
    >
      {{ option.label }}
    </UiToggleGroupItem>
  </UiToggleGroup>
</template>
