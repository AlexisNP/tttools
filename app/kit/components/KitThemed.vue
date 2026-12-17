<script setup lang="ts">
import { kitModeKey, type KitMode } from "../mode"
import { RING_TOKEN, THEME_TOKENS } from "../tokens"

const { stack = false } = defineProps<{
  /** Light and dark copies one above the other in "both" mode, for content too wide to halve */
  stack?: boolean
}>()

const mode = inject(kitModeKey, ref<KitMode>("both"))

/**
 * Tailwind declares its `--color-*` variables on the root, where they take the root's (light)
 * values: hand-written CSS reading them (the event colours, scoped styles) would stay light in
 * the dark copy. Declared again here, they read the dark values below it, as on a dark page.
 */
const darkColours = Object.fromEntries(
  [
    ...THEME_TOKENS.filter((token) => token.kind === "color").map((token) => token.name),
    RING_TOKEN
  ].map((name) => [`--color-${name.slice(2)}`, `var(${name})`])
)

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
      :style="darkColours"
      data-kit-theme="dark"
    >
      <slot theme="dark" />
    </div>
  </div>
</template>
