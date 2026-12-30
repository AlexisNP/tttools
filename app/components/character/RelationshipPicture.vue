<script lang="ts" setup>
import { PhTag } from "@phosphor-icons/vue"
import type { RelationshipTarget } from "@@/models/Relationships"

const { target, variant = "row" } = defineProps<{
  target: RelationshipTarget
  variant?: "row" | "thumbnail"
}>()
</script>

<template>
  <CharacterPortrait v-if="target.type === 'character'" :image="target.portraitPath" :variant />
  <span
    v-else
    class="grid shrink-0 place-items-center rounded-sm border border-(--fg-color) bg-(--bg-color) text-(--fg-color)"
    :class="[variant === 'row' ? 'size-10' : 'size-8', `element-${target.color ?? 'none'}`]"
    aria-hidden="true"
  >
    <PhTag :size="variant === 'row' ? 20 : 16" />
  </span>
</template>
