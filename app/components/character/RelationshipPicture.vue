<script lang="ts" setup>
import { PhCalendarBlank, PhTag } from "@phosphor-icons/vue"
import type { RelationshipTarget } from "@@/models/Relationships"

const { target, variant = "row" } = defineProps<{
  target: RelationshipTarget
  variant?: "row" | "thumbnail"
}>()

const isEvent = computed(() => target.type === "event")
</script>

<template>
  <CharacterPortrait v-if="target.type === 'character'" :image="target.portraitPath" :variant />
  <span
    v-else
    class="grid shrink-0 place-items-center rounded-sm bg-(--bg-color) text-(--fg-color)"
    :class="[
      variant === 'row' ? 'size-10' : 'size-8',
      isEvent || 'border border-(--fg-color)',
      `element-${target.color ?? 'none'}`
    ]"
    aria-hidden="true"
  >
    <component :is="isEvent ? PhCalendarBlank : PhTag" :size="variant === 'row' ? 20 : 16" />
  </span>
</template>
