<script setup lang="ts">
import { kitModeKey, type KitMode } from "../mode"

const mode = inject(kitModeKey, ref<KitMode>("both"))
</script>

<template>
  <div
    data-testid="kit-themed"
    :class="['grid gap-px rounded-lg border overflow-hidden', mode === 'both' && 'md:grid-cols-2']"
  >
    <!-- The page itself is light in "both" mode and carries the chosen mode otherwise -->
    <div class="min-w-0 bg-background text-foreground p-4" data-kit-theme="page">
      <slot />
    </div>
    <!-- The dark variant and the dark tokens both apply below a .dark element -->
    <div
      v-if="mode === 'both'"
      class="dark min-w-0 bg-background text-foreground p-4"
      data-kit-theme="dark"
    >
      <slot />
    </div>
  </div>
</template>
