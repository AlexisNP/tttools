<script setup lang="ts">
import { PhWarning, PhWarningCircle } from "@phosphor-icons/vue"

/**
 * A callout, on the paper grain. `warning`: what a save will do that the person may not expect
 * (events kept as orphans, a category's events losing it). `destructive`: an error that needs
 * explaining, under its field. The content goes in the slot; a list in it keeps its bullets.
 * The `icon` slot replaces the icon.
 */
const { tone = "warning" } = defineProps<{
  tone?: "warning" | "destructive"
}>()
</script>

<template>
  <div
    :data-tone="tone"
    :class="[
      'grain flex items-start gap-2 rounded-md border p-3 text-sm',
      tone === 'destructive'
        ? 'border-destructive bg-destructive-muted text-destructive'
        : 'border-warning bg-warning-muted text-warning-foreground'
    ]"
  >
    <span class="mt-0.5 flex shrink-0" aria-hidden="true">
      <slot name="icon">
        <PhWarningCircle v-if="tone === 'destructive'" size="16" weight="bold" />
        <PhWarning v-else size="16" weight="bold" />
      </slot>
    </span>
    <div class="min-w-0 space-y-1">
      <slot />
    </div>
  </div>
</template>
