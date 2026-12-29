<script lang="ts" setup>
import { moonLitPath } from "~/utils/calendar/moonShape"

/**
 * A moon in one of its phases, as moon emoji draw them: the dark part in the shadow colour,
 * the lit part in the moon's colour, ringed with the moon's colour so a new moon still shows
 * on dark backgrounds. A private moon (hidden from viewers) has a dashed ring. Its size comes
 * from the parent (`class="size-3"`); it says nothing to screen readers, so the parent names it.
 */
const props = defineProps<{
  /** Index in `moonPhases`: 0 is the new moon, 4 the full moon */
  phase: number
  color: string
  shadowColor: string
  hidden?: boolean
}>()

const litPath = computed(() => moonLitPath(props.phase))
</script>

<template>
  <svg
    viewBox="0 0 20 20"
    class="shrink-0"
    :class="{ 'opacity-70': hidden }"
    aria-hidden="true"
    data-testid="moon"
    :data-phase="phase"
  >
    <circle cx="10" cy="10" r="9" :fill="shadowColor" />
    <path v-if="litPath" :d="litPath" :fill="color" data-testid="moon-lit" />
    <circle
      cx="10"
      cy="10"
      r="9"
      fill="none"
      :stroke="color"
      stroke-width="1.5"
      :stroke-dasharray="hidden ? '3 2.5' : undefined"
    />
  </svg>
</template>
