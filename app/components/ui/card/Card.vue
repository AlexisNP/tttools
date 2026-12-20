<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"
import { focusRing } from "@/lib/interactive"

/** A card that is a link or a button underlines its title on hover (see CardTitle) */
const props = defineProps<{
  class?: HTMLAttributes["class"]
  link?: string
  hasClick?: boolean
  /** Name of the full-card link or button, which has no text of its own */
  label?: string
}>()

const emit = defineEmits(["on-click"])
</script>

<template>
  <div
    :class="
      cn(
        'rounded-lg border border-border bg-card text-card-foreground isolate',
        { 'group/card relative': props.link || props.hasClick },
        props.class
      )
    "
  >
    <NuxtLink
      v-if="props.link"
      :to="props.link"
      :aria-label="props.label"
      :class="cn('absolute inset-0 z-10 cursor-pointer rounded-lg', focusRing)"
    />
    <button
      v-if="props.hasClick"
      type="button"
      :aria-label="props.label"
      :class="cn('absolute inset-0 z-10 cursor-pointer rounded-lg', focusRing)"
      @click="emit('on-click')"
    />

    <slot />
  </div>
</template>
