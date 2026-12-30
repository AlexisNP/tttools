<script lang="ts" setup>
import { PhEyeClosed } from "@phosphor-icons/vue"
import type { Category } from "@@/models/Category"

defineProps<{
  category: Category | null
  noneText: string
  countText: string
  privateText: string
}>()
</script>

<template>
  <header class="mb-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
    <h2
      class="bgc min-w-0 font-display text-card-title before:shrink-0"
      :class="`element-${category?.color ?? 'none'}`"
    >
      <span class="min-w-0 wrap-anywhere">
        {{ category ? capitalize(category.name) : noneText }}
      </span>
    </h2>
    <span class="text-sm text-muted-foreground">{{ countText }}</span>
    <span v-if="category?.hidden" class="flex items-center gap-1 text-sm text-muted-foreground">
      <PhEyeClosed size="16" aria-hidden="true" />
      {{ privateText }}
    </span>
  </header>
</template>
