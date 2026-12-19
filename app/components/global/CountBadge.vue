<script setup lang="ts">
/**
 * A count pinned to the corner of an icon button (the orphaned events to salvage), in the
 * warning colours. The button's name says the count to screen readers, so this is hidden.
 */
defineProps<{ count: number }>()
</script>

<template>
  <span
    class="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full border border-warning bg-warning-muted px-1 text-xs font-bold text-warning-foreground"
    aria-hidden="true"
    data-testid="count-badge"
  >
    {{ count }}
  </span>
</template>
