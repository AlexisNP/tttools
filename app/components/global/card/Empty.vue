<script setup lang="ts">
/**
 * The sheet a list shows when it has nothing in it: a sentence that says what to do next, any
 * action under it, and the foot ridge.
 */
</script>

<template>
  <div
    class="grain overflow-hidden rounded-lg border bg-card text-card-foreground"
    data-testid="card-empty"
  >
    <div class="max-w-prose space-y-4 p-6">
      <slot />
    </div>
    <Ridge variant="foot" class="rounded-b-[calc(var(--radius)-1px)]" />
  </div>
</template>
