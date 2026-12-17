<script setup lang="ts">
import { kitModeKey, type KitMode } from "../mode"

const { stack = false } = defineProps<{
  /** Light and dark copies one above the other in "both" mode, for content too wide to halve */
  stack?: boolean
}>()

const mode = inject(kitModeKey, ref<KitMode>("both"))

defineSlots<{
  /** `theme` tells the copies apart, for ids that must stay unique on the page */
  default(props: { theme: "page" | "dark" }): unknown
}>()
</script>

<template>
  <div
    data-testid="kit-themed"
    :class="[
      'grid gap-px rounded-lg border overflow-hidden',
      mode === 'both' && !stack && 'md:grid-cols-2'
    ]"
  >
    <!-- The page itself is light in "both" mode and carries the chosen mode otherwise -->
    <div class="min-w-0 bg-background text-foreground p-4" data-kit-theme="page">
      <slot theme="page" />
    </div>
    <!-- The dark variant and the dark tokens both apply below a .dark element -->
    <div
      v-if="mode === 'both'"
      class="dark min-w-0 bg-background text-foreground p-4"
      data-kit-theme="dark"
    >
      <slot theme="dark" />
    </div>
  </div>
</template>
