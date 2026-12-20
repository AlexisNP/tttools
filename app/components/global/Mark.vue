<script setup lang="ts">
import type { RouteLocationRaw } from "vue-router"
import { NuxtLink } from "#components"
import { focusRing } from "@/lib/interactive"

/** The logo: a crescent in a circle, and the name. With `to`, it is a link there. */
const { to = undefined, compact = false } = defineProps<{
  to?: RouteLocationRaw
  /** Below 640px, the symbol alone: give the mark an `aria-label` then, as the name is hidden */
  compact?: boolean
}>()
</script>

<template>
  <component
    :is="to ? NuxtLink : 'span'"
    :to
    :class="['inline-flex items-center gap-2 rounded-sm text-foreground', to && focusRing]"
    data-testid="mark"
  >
    <svg
      width="26"
      height="26"
      viewBox="0 0 26 26"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      class="shrink-0"
    >
      <circle cx="13" cy="13" r="11" />
      <path d="M13 2 A11 11 0 0 1 13 24 A7 11 0 0 0 13 2 Z" fill="currentColor" />
    </svg>
    <span :class="['font-display text-xl leading-none font-normal', compact && 'max-sm:sr-only']">
      TTTools
    </span>
  </component>
</template>
