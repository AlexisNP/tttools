<script setup lang="ts">
import { cn } from "@/lib/utils"

/**
 * A count in the warning colours. By default it is pinned to the corner of an icon button (the
 * orphaned events to salvage), whose name says the count to screen readers, so it is hidden.
 * `inline` places it after a label instead (a tab's count), where screen readers read it.
 */
const { inline = false } = defineProps<{ count: number; inline?: boolean }>()
</script>

<template>
  <span
    :class="
      cn(
        'grid h-5 min-w-5 place-items-center rounded-full border border-warning bg-warning-muted px-1 text-xs font-bold text-warning-foreground tabular-nums',
        inline ? 'ml-1.5 -my-0.5 inline-grid' : 'absolute -top-1.5 -right-1.5'
      )
    "
    :aria-hidden="inline ? undefined : 'true'"
    data-testid="count-badge"
  >
    {{ count }}
  </span>
</template>
