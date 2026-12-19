<script setup lang="ts">
import { PhWarning } from "@phosphor-icons/vue"

/**
 * What a save will do that the person may not expect (events kept as orphans, a category's
 * events losing it): the warning tint, its ink, and a warning icon. The content goes in the
 * slot; a list in it keeps its bullets.
 */
</script>

<template>
  <div
    class="flex items-start gap-2 rounded-md border border-warning bg-warning-muted p-3 text-sm text-warning-foreground"
  >
    <PhWarning size="16" weight="bold" class="mt-0.5 shrink-0" aria-hidden="true" />
    <div class="min-w-0 space-y-1">
      <slot />
    </div>
  </div>
</template>
